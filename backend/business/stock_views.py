from django.db import transaction
from django.db.models import Q
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from store import jobs
from store.manage_views import OwnerView

from . import stock
from .access import Role
from .models import StockSettings
from .once import once
from .serializers import StockEntrySerializer, StockSettingsSerializer
from .staff_views import read


class StockView(OwnerView):
    """A correction, a delivery or a stocktaking, for one product or many."""

    open_to = Role.HELPER

    def post(self, request):
        data = read(StockEntrySerializer, request)
        with transaction.atomic():
            _submission, is_first = once(self.shop, "stock", data["request_id"])
            products = stock.lock_products([line["product"] for line in data["items"]])
            if len(products) != len(data["items"]) or any(p.shop_id != self.shop.pk for p in products.values()):
                raise ValidationError({"items": _("Choose products from your own list.")})
            if is_first:
                for line in data["items"]:
                    product = products[line["product"]]
                    change = line["stock"] - product.stock if "stock" in line and data["reason"] == "count" else line["change"]
                    stock.move(product, change, data["reason"], by=request.user, note=data["note"])
            transaction.on_commit(lambda: jobs.send_stock_alerts(self.shop))
        return Response([{"product": p.pk, "stock": p.stock} for p in products.values()])


class StockHistoryView(OwnerView):
    open_to = Role.HELPER

    def get(self, request):
        changes = self.shop.stock_changes.select_related("by", "order")
        params = request.query_params
        if params.get("product", "").isdigit():
            changes = changes.filter(product=params["product"])
        if reason := params.get("reason"):
            changes = changes.filter(reason=reason)
        if query := params.get("query"):
            changes = changes.filter(Q(product_name__icontains=query) | Q(product__sku__icontains=query))
        pages = PageNumberPagination()
        pages.page_size = 20
        rows = pages.paginate_queryset(changes, request, view=self)
        return pages.get_paginated_response(
            [
                {
                    "id": c.pk,
                    "product": c.product_id,
                    "product_name": c.product_name,
                    "change": c.change,
                    "stock_after": c.stock_after,
                    "reason": c.reason,
                    "reason_label": c.get_reason_display(),
                    "order": c.order.number if c.order else None,
                    "by": c.by.display_name if c.by else "",
                    "note": c.note,
                    "created_at": c.created_at,
                }
                for c in rows
            ]
        )


class StockSettingsView(OwnerView):
    open_to = {"GET": Role.HELPER, "PATCH": Role.MANAGER}

    def get(self, request):
        return Response(StockSettingsSerializer(StockSettings.of(self.shop)).data)

    def patch(self, request):
        settings, _created = StockSettings.objects.get_or_create(shop=self.shop)
        serializer = StockSettingsSerializer(settings, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
