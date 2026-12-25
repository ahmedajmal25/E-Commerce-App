"""What shoppers see: legal pages, and their order's documents and returns."""

from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from store.shop import get_shop_for_customers
from store.views import my_orders

from . import documents, legal, returns
from .serializers import ReturnRequestInput, ReturnSerializer, order_summary


def pdf_response(document):
    response = HttpResponse(documents.pdf_of(document), content_type="application/pdf")
    response["Content-Disposition"] = f'attachment; filename="{document.number}.pdf"'
    return response


class CheckoutInfoView(APIView):
    def get(self, request):
        return Response(legal.checkout_info(get_shop_for_customers(request)))


class LegalPageView(APIView):
    def get(self, request, kind):
        if kind not in legal.titles():
            raise NotFound
        return Response(legal.page(get_shop_for_customers(request), kind))


class OrderView(APIView):
    def order(self, number):
        return get_object_or_404(my_orders(self.request), number=number)


def summary(order):
    requests = order.returns.prefetch_related("items")
    return {**order_summary(order), "returns": ReturnSerializer(requests, many=True).data}


class OrderAftersalesView(OrderView):
    def get(self, request, number):
        return Response(summary(self.order(number)))


class OrderDocumentView(OrderView):
    def get(self, request, number, document):
        return pdf_response(get_object_or_404(self.order(number).documents, number=document))


class OrderReturnsView(OrderView):
    """Also the online withdrawal function: a guest first opens the order with its
    number and email address."""

    def get_throttles(self):
        self.throttle_scope = "lookup"
        return [ScopedRateThrottle()] if self.request.method == "POST" else []

    def post(self, request, number):
        order = self.order(number)
        given = ReturnRequestInput(data=request.data)
        given.is_valid(raise_exception=True)
        data = given.validated_data
        returns.create(
            order, data.pop("items"), data.pop("name"), data.pop("email"), **data
        )
        return Response(summary(order), status=201)
