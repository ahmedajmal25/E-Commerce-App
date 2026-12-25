import csv

from django.contrib.auth import logout
from django.db import transaction
from django.db.models import ProtectedError
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from store.manage_views import ExportView, OwnerView
from store.product_list import safe_cell

from . import customers
from .access import Role
from .serializers import CustomerNoteSerializer
from .staff_views import read


class CustomersView(OwnerView):
    open_to = Role.HELPER

    def get(self, request):
        money = self.role.includes(Role.MANAGER)
        sort = request.query_params.get("sort", "last_order")
        if sort == "spent" and not money:
            sort = "last_order"
        rows = customers.list_customers(self.shop, request.query_params.get("query", ""), sort)
        pages = PageNumberPagination()
        pages.page_size = 20
        page = pages.paginate_queryset(rows, request, view=self)
        return pages.get_paginated_response(customers.describe(self.shop, page, money))


class CustomersExportView(ExportView):
    open_to = Role.MANAGER
    filename = "customers.csv"

    def write(self, file):
        rows = list(customers.list_customers(self.shop, sort="name"))
        writer = csv.writer(file)
        writer.writerow(["email", "name", "orders", "total_spent", "last_order", "note"])
        for row in customers.describe(self.shop, rows, True):
            writer.writerow(
                safe_cell(cell)
                for cell in [row["email"], row["name"], row["orders"], row["total_spent"],
                             f"{row['last_order']:%Y-%m-%d}", row["note"]]  # fmt: skip
            )


class CustomerView(OwnerView):
    open_to = {"GET": Role.HELPER, "PATCH": Role.HELPER}

    def customer(self, pk):
        return get_object_or_404(self.shop.customers, pk=pk)

    def data(self, customer):
        money = self.role.includes(Role.MANAGER)
        rows = [r for r in customers.list_customers(self.shop) if r["key"] == customer.email]
        if not rows:
            raise NotFound
        orders = customers.placed_orders(self.shop).filter(key=customer.email).order_by("-created_at")
        return {
            **customers.describe(self.shop, rows, money)[0],
            "order_list": [
                {
                    "number": o.number,
                    "status": o.status,
                    "status_label": o.status_label,
                    "total": str(o.total),
                    "currency": o.currency,
                    "created_at": o.created_at,
                }
                for o in orders[:100]
            ],
        }

    def get(self, request, pk):
        return Response(self.data(self.customer(pk)))

    def patch(self, request, pk):
        customer = self.customer(pk)
        customer.note = read(CustomerNoteSerializer, request)["note"]
        customer.save(update_fields=["note"])
        return Response(self.data(customer))


class PersonExportView(OwnerView):
    """Everything held about one person, to send to them."""

    open_to = Role.MANAGER

    def get(self, request, pk):
        customer = get_object_or_404(self.shop.customers, pk=pk)
        response = JsonResponse(customers.export_person(customer), json_dumps_params={"indent": 2, "ensure_ascii": False})
        response["Content-Disposition"] = 'attachment; filename="customer-data.json"'
        return response


class EraseCustomerView(OwnerView):
    open_to = Role.MANAGER

    def post(self, request, pk):
        customers.erase(get_object_or_404(self.shop.customers, pk=pk), request.user)
        return Response(status=204)


class DeleteAccountView(APIView):
    """A shopper removes their own account. Their orders stay with the shops."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        user = request.user
        if not user.check_password(str(request.data.get("password", ""))):
            raise ValidationError({"password": _("This password isn't right.")})
        if hasattr(user, "shop") or user.is_staff:
            raise ValidationError({"detail": _("This account runs a shop. Contact support to close it.")})
        try:
            with transaction.atomic():
                user.orders.update(user=None)
                logout(request)
                user.delete()
        except ProtectedError:
            raise ValidationError({"detail": _("This account can't be deleted here. Contact support.")})
        return Response(status=204)
