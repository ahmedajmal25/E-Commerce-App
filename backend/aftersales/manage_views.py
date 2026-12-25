"""The owner dashboard's part: seller details, documents, returns and legal texts."""

from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import translation
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from store.manage_views import OwnerView

from . import documents, export, legal, refunds, returns
from .models import LegalPage, ReturnRequest, Seller
from .seller import missing_details, seller_of, seller_warnings
from .serializers import (
    AnswerInput,
    LegalTextInput,
    ManageReturnSerializer,
    ReceiveInput,
    RefundInput,
    SellerSerializer,
    order_summary,
)
from .views import pdf_response


class SellerView(OwnerView):
    def answer(self, **extra):
        seller = seller_of(self.shop)
        return Response(
            {
                **SellerSerializer(seller).data,
                "missing": missing_details(seller),
                "warnings": seller_warnings(self.shop),
                "waiting_invoices": self.shop.orders.filter(outstanding_invoice__isnull=False).count(),
                **extra,
            }
        )

    def get(self, request):
        return self.answer()

    def patch(self, request):
        seller, _created = Seller.objects.get_or_create(shop=self.shop)
        given = SellerSerializer(seller, data=request.data, partial=True)
        given.is_valid(raise_exception=True)
        given.save()
        return self.answer(invoices_made=documents.issue_outstanding(self.shop))


class OrderView(OwnerView):
    def order(self, number):
        return get_object_or_404(self.shop.orders, number=number)

    def summary(self, order):
        order.refresh_from_db()
        requests = order.returns.prefetch_related("items")
        return Response(
            {
                **order_summary(order),
                "refunded": str(refunds.refunded(order)),
                "refundable": str(order.total - refunds.refunded(order)),
                "refund_method": refunds.method_for(order),
                "returns": ManageReturnSerializer(requests, many=True).data,
            }
        )


class OrderAftersalesView(OrderView):
    def get(self, request, number):
        return self.summary(self.order(number))


class OrderRefundView(OrderView):
    def post(self, request, number):
        order = self.order(number)
        given = RefundInput(data=request.data)
        given.is_valid(raise_exception=True)
        refunds.give_back(order, **given.validated_data)
        return self.summary(order)


class DocumentView(OwnerView):
    def get(self, request, pk):
        return pdf_response(get_object_or_404(self.shop.documents, pk=pk))


class ExportView(OwnerView):
    def get(self, request):
        month = request.query_params.get("month", "")
        try:
            year, number = (int(part) for part in month.split("-"))
            assert 2000 <= year <= 2100 and 1 <= number <= 12
        except (ValueError, AssertionError):
            raise ValidationError({"month": _("Choose a month, such as 2026-12.")})
        response = HttpResponse(
            export.zipped(self.shop, year, number), content_type="application/zip"
        )
        response["Content-Disposition"] = f'attachment; filename="invoices-{year}-{number:02d}.zip"'
        return response


class ReturnsView(OwnerView):
    def get(self, request):
        found = ReturnRequest.objects.filter(order__shop=self.shop).select_related("order")
        if status := request.query_params.get("status"):
            found = found.filter(status__in=status.split(","))
        return self.page(found.prefetch_related("items"), ManageReturnSerializer)


class ReturnActionView(OwnerView):
    def post(self, request, pk, action):
        found = get_object_or_404(ReturnRequest, pk=pk, order__shop=self.shop)
        inputs = {
            "accept": AnswerInput, "decline": AnswerInput, "receive": ReceiveInput,
            "refund": RefundInput,
        }  # fmt: skip
        if action not in inputs:
            raise NotFound
        given = inputs[action](data=request.data)
        given.is_valid(raise_exception=True)
        data = dict(given.validated_data)
        if action in ["accept", "decline"]:
            returns.answer(found, action == "accept", **data)
        elif action == "receive":
            returns.receive(found, data.get("restock"))
        else:
            data.pop("reason", None)
            returns.refund(found, **data)
        found.refresh_from_db()
        return Response(ManageReturnSerializer(found).data)


class LegalTextsView(OwnerView):
    """?language= picks which version to read or edit."""

    def language(self, value):
        return value if value in ["en", "de", "fr", "es"] else self.shop.language

    def get(self, request):
        with translation.override(self.language(request.query_params.get("language"))):
            return Response([legal.page(self.shop, kind) for kind in legal.titles()])


class LegalTextView(LegalTextsView):
    def kind(self, kind):
        if kind not in legal.titles():
            raise NotFound
        return kind

    def put(self, request, kind):
        given = LegalTextInput(data=request.data)
        given.is_valid(raise_exception=True)
        data = given.validated_data
        LegalPage.objects.update_or_create(
            shop=self.shop, kind=self.kind(kind), language=data["language"],
            defaults={"text": data["text"]},
        )  # fmt: skip
        with translation.override(data["language"]):
            return Response(legal.page(self.shop, kind))

    def delete(self, request, kind):
        language = self.language(request.query_params.get("language"))
        LegalPage.objects.filter(shop=self.shop, kind=self.kind(kind), language=language).delete()
        with translation.override(language):
            return Response(legal.page(self.shop, kind))
