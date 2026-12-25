from django.db import transaction
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from store import checkout
from store.manage_serializers import ManageOrderSerializer
from store.manage_views import OwnerView
from store.models import Order, OrderItem
from store.tables import MAX_BYTES, BadFile

from . import offline, tracking
from .access import Role, require
from .once import once
from .serializers import (
    NoteSerializer,
    OfflineOrderSerializer,
    PaymentReceivedSerializer,
    ShipManySerializer,
)
from .staff_views import read
from .timeline import Kind, record

TO_SHIP = [Order.Status.PAID, Order.Status.CONFIRMED]


class HelperView(OwnerView):
    open_to = Role.HELPER

    def order(self, number):
        return get_object_or_404(self.shop.orders, number=number)

    def order_data(self, order):
        return ManageOrderSerializer(order).data


def ship_each(parcels, by):
    """[{number, carrier, tracking_number, order}] One failure doesn't stop the rest."""
    shipped, failed = [], []
    for parcel in parcels:
        order = parcel["order"]
        try:
            checkout.ship(order, parcel["carrier"], parcel["tracking_number"], by=by)
            shipped.append(order.number)
        except (ValidationError, APIException) as error:
            detail = error.detail.get("detail", error.detail) if isinstance(error.detail, dict) else error.detail
            failed.append({"number": order.number, "problem": str(detail[0] if isinstance(detail, list) else detail)})
    return {"shipped": shipped, "failed": failed}


class ShipManyView(HelperView):
    def post(self, request):
        data = read(ShipManySerializer, request)
        found = {o.number: o for o in self.shop.orders.filter(number__in=data["numbers"])}
        missing = [n for n in data["numbers"] if n not in found]
        parcels = [
            {"order": o, "carrier": data["carrier"], "tracking_number": ""} for o in found.values()
        ]
        result = ship_each(parcels, request.user)
        result["failed"] += [{"number": n, "problem": _("You have no order with this number.")} for n in missing]
        return Response(result)


class TrackingFileView(HelperView):
    """Upload the carrier's file to see what it would do, then again with
    confirm=true to mark those orders as shipped."""

    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        file = request.FILES.get("file")
        if not file:
            raise ValidationError({"detail": _("Choose the file from your carrier.")})
        mapping = {}
        for field in tracking.FIELDS:
            column = request.data.get(f"column_{field.name}", "")
            if str(column).isdigit():
                mapping[field.name] = int(column)
        carrier = request.data.get("carrier", "")
        carrier = carrier if carrier in {"other", *tracking.CARRIERS} else ""
        try:
            result = tracking.match_parcels(self.shop, file.read(MAX_BYTES + 1), carrier, mapping)
        except BadFile as error:
            raise ValidationError({"detail": str(error)})
        if str(request.data.get("confirm", "")).lower() != "true":
            return Response(result)
        orders = {o.number: o for o in self.shop.orders.filter(number__in=[p["number"] for p in result["ready"]])}
        parcels = [{**p, "order": orders[p["number"]]} for p in result["ready"]]
        return Response({**result, **ship_each(parcels, request.user)})


class PackingListView(HelperView):
    """Every order that still has to be packed, and what to fetch from the shelves."""

    def get(self, request):
        orders = self.shop.orders.filter(status__in=TO_SHIP).order_by("created_at")
        orders = orders.prefetch_related("items")
        pick = (
            OrderItem.objects.filter(order__in=orders.values("pk"))
            .order_by()
            .values("name", "product__sku")
            .annotate(quantity=Sum("quantity"))
            .order_by("name")
        )
        return Response(
            {
                "orders": [
                    {
                        "number": o.number,
                        "created_at": o.created_at,
                        "full_name": o.full_name,
                        "pickup": o.pickup,
                        "address": o.address,
                        "postal_code": o.postal_code,
                        "city": o.city,
                        "country": o.country,
                        "note": o.note,
                        "items": [{"name": i.name, "quantity": i.quantity} for i in o.items.all()],
                    }
                    for o in orders
                ],
                "products": [
                    {"name": row["name"], "sku": row["product__sku"] or "", "quantity": row["quantity"]}
                    for row in pick
                ],
            }
        )


class OfflineOrderView(HelperView):
    """A sale in the shop or by phone."""

    def data(self):
        serializer = OfflineOrderSerializer(data=self.request.data, context={"shop": self.shop})
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def post(self, request):
        data = self.data()
        if "request_id" not in data:
            raise ValidationError({"request_id": _("This field is required.")})
        order, is_new = offline.enter_order(self.shop, request.user, data)
        return Response(self.order_data(order), status=201 if is_new else 200)


class OfflineTotalView(OfflineOrderView):
    def post(self, request):
        data = {**self.data()}
        data.pop("expected_total", None)
        order = offline.preview_order(self.shop, request.user, data)
        return Response(
            {name: str(getattr(order, name)) for name in ["subtotal", "discount", "shipping", "tax", "total"]}
            | {"tax_included": order.tax_included, "currency": order.currency}
        )


class PaymentReceivedView(HelperView):
    def post(self, request, number):
        order = self.order(number)
        offline.receive_payment(order, read(PaymentReceivedSerializer, request)["method"], request.user)
        return Response(self.order_data(self.order(number)))


def event_data(event, user):
    return {
        "id": event.pk,
        "kind": event.kind,
        "label": event.get_kind_display(),
        "by": event.by.display_name if event.by else "",
        "is_mine": event.by_id == user.pk,
        "text": event.text,
        "data": event.data,
        "created_at": event.created_at,
    }


class TimelineView(HelperView):
    def get(self, request, number):
        events = self.order(number).events.select_related("by")
        return Response([event_data(e, request.user) for e in events])


class NotesView(HelperView):
    @transaction.atomic
    def post(self, request, number):
        order = self.order(number)
        data = read(NoteSerializer, request)
        submission, is_first = once(self.shop, "note", data["request_id"])
        if is_first:
            event = record(order, Kind.NOTE, request.user, data["text"])
            submission.result = str(event.pk)
            submission.save(update_fields=["result"])
        else:
            event = get_object_or_404(order.events, pk=submission.result)
        return Response(event_data(event, request.user), status=201 if is_first else 200)


class NoteView(HelperView):
    def delete(self, request, number, pk):
        note = get_object_or_404(self.order(number).events, pk=pk, kind=Kind.NOTE)
        if note.by_id != request.user.pk:
            require(self.role, Role.MANAGER)
        note.delete()
        return Response(status=204)
