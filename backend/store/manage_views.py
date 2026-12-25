"""The API behind the shop owner's dashboard."""

from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Count, F, ProtectedError, Q, Sum
from django.db.models.functions import TruncDate
from django.http import FileResponse, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from . import billing, checkout, jobs
from .csv_import import (
    BadFile,
    MAX_BYTES,
    decode,
    export_orders,
    export_products,
    read_products,
    save_products,
)
from .manage_serializers import (
    CategorySettingsSerializer,
    DiscountSerializer,
    ManageOrderSerializer,
    ProductSettingsSerializer,
    ReviewModerationSerializer,
    ShipSerializer,
    ShopSettingsSerializer,
    create_shop,
)
from .models import Order, OrderItem, Review, Shop, validate_shop_slug
from .pricing import money
from .shop import preview_token

SAMPLE_CSV = Path(__file__).parent / "sample_data" / "products.csv"
LOW_STOCK = 5
IMPORT_KEY = "csv_import"


class OwnerView(APIView):
    """Everything below here is limited to the signed-in owner's own shop."""

    permission_classes = [IsAuthenticated]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        self.shop = Shop.objects.filter(owner=request.user).first()
        if self.shop is None:
            raise NotFound("You don't have a shop yet.")

    def save(self, serializer_class, instance=None, *, partial=False, **extra):
        serializer = serializer_class(
            instance, data=self.request.data, partial=partial, context={"shop": self.shop}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(**extra)
        code = status.HTTP_200_OK if instance else status.HTTP_201_CREATED
        return Response(serializer.data, status=code)

    def page(self, queryset, serializer_class):
        pages = PageNumberPagination()
        pages.page_size = 20
        rows = pages.paginate_queryset(queryset, self.request, view=self)
        data = serializer_class(rows, many=True, context={"shop": self.shop}).data
        return pages.get_paginated_response(data)


class PlatformView(APIView):
    """Facts for the landing page."""

    def get(self, request):
        return Response(
            {
                "name": settings.PLATFORM_NAME,
                "price": settings.PLAN_PRICE_LABEL,
                "trial_days": 14,
                "demo_payments": settings.DEMO_PAYMENTS,
            }
        )


# --- Shop -----------------------------------------------------------------


class ManageShopView(OwnerView):
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def initial(self, request, *args, **kwargs):
        if request.method == "POST":  # The only request made before there is a shop.
            APIView.initial(self, request, *args, **kwargs)
        else:
            super().initial(request, *args, **kwargs)

    def get(self, request):
        return Response(ShopSettingsSerializer(self.shop).data)

    def post(self, request):
        serializer = ShopSettingsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        create_shop(request.user, serializer)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def patch(self, request):
        return self.save(ShopSettingsSerializer, self.shop, partial=True)


class AddressCheckView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "typing"

    def get(self, request):
        slug = request.query_params.get("slug", "")
        try:
            validate_shop_slug(slug)
        except DjangoValidationError as error:
            return Response({"available": False, "problem": error.message})
        taken = Shop.objects.filter(slug=slug).exists()
        problem = "Another shop already uses this address." if taken else ""
        return Response({"available": not taken, "problem": problem})


class PublishView(OwnerView):
    def post(self, request):
        publish = request.data.get("published") is True
        if publish and not self.shop.products.filter(is_active=True).exists():
            raise ValidationError({"detail": "Add at least one product before you open."})
        self.shop.is_published = publish
        self.shop.save(update_fields=["is_published"])
        return Response(ShopSettingsSerializer(self.shop).data)


class PreviewView(OwnerView):
    """A link that opens the shop before it's published. It works for a day."""

    def post(self, request):
        return Response({"url": f"{self.shop.url}/?preview={preview_token(self.shop)}"})


# --- Overview -------------------------------------------------------------


class OverviewView(OwnerView):
    def get(self, request):
        try:
            days = min(max(int(request.query_params.get("days", 30)), 1), 365)
        except ValueError:
            days = 30
        today = timezone.now().date()
        start = today - timedelta(days=days - 1)
        sales = self.shop.orders.exclude(status__in=["pending", "cancelled"]).filter(
            refunded_at=None
        )
        recent = sales.filter(created_at__date__gte=start)
        before = sales.filter(
            created_at__date__gte=start - timedelta(days=days), created_at__date__lt=start
        )

        def totals(orders):
            row = orders.aggregate(revenue=Sum("total"), orders=Count("id"))
            return {"revenue": str(money(row["revenue"] or 0)), "orders": row["orders"]}

        by_day = {
            row["day"]: row
            for row in recent.annotate(day=TruncDate("created_at"))
            .order_by()
            .values("day")
            .annotate(revenue=Sum("total"), orders=Count("id"))
        }
        series = []
        for offset in range(days):
            day = start + timedelta(days=offset)
            row = by_day.get(day, {})
            series.append(
                {
                    "date": day.isoformat(),
                    "revenue": str(money(row.get("revenue", 0))),
                    "orders": row.get("orders", 0),
                }
            )
        best = (
            OrderItem.objects.filter(order__in=recent)
            .order_by()
            .values("name")
            .annotate(sold=Sum("quantity"), revenue=Sum(F("price") * F("quantity")))
            .order_by("-sold")[:5]
        )
        low = self.shop.products.filter(is_active=True, stock__lte=LOW_STOCK).order_by("stock")
        return Response(
            {
                "days": days,
                "current": totals(recent),
                "previous": totals(before),
                "series": series,
                "best_sellers": [{**row, "revenue": str(money(row["revenue"]))} for row in best],
                "low_stock": list(low.values("id", "name", "option", "stock")[:8]),
                "to_ship": self.shop.orders.filter(status__in=["paid", "confirmed"]).count(),
                "setup": {
                    "logo": bool(self.shop.logo),
                    "products": self.shop.products.exists(),
                    "payments": self.shop.stripe_ready
                    or self.shop.accepts_pay_on_delivery
                    or settings.DEMO_PAYMENTS,
                    "published": self.shop.is_published,
                },
            }
        )


# --- Products -------------------------------------------------------------


class ProductsView(OwnerView):
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        products = self.shop.products.select_related("category")
        params = request.query_params
        if query := params.get("query"):
            products = products.filter(
                Q(name__icontains=query) | Q(sku__icontains=query) | Q(option__icontains=query)
            )
        if params.get("category", "").isdigit():
            products = products.filter(category=params["category"])
        if params.get("status") == "low":
            products = products.filter(is_active=True, stock__lte=LOW_STOCK)
        elif params.get("status") == "hidden":
            products = products.filter(is_active=False)
        return self.page(products, ProductSettingsSerializer)

    def post(self, request):
        return self.save(ProductSettingsSerializer, shop=self.shop)


class ProductView(OwnerView):
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def product(self, pk):
        return get_object_or_404(self.shop.products, pk=pk)

    def get(self, request, pk):
        product = self.product(pk)
        return Response(ProductSettingsSerializer(product, context={"shop": self.shop}).data)

    def patch(self, request, pk):
        response = self.save(ProductSettingsSerializer, self.product(pk), partial=True)
        jobs.send_stock_alerts(self.shop)
        return response

    def delete(self, request, pk):
        self.product(pk).delete()  # Past orders keep their own copy of the details.
        return Response(status=status.HTTP_204_NO_CONTENT)


class CategoriesView(OwnerView):
    def get(self, request):
        categories = self.shop.categories.annotate(product_count=Count("products"))
        return Response(CategorySettingsSerializer(categories, many=True).data)

    def post(self, request):
        return self.save(CategorySettingsSerializer, shop=self.shop)


class CategoryView(OwnerView):
    def patch(self, request, pk):
        category = get_object_or_404(self.shop.categories, pk=pk)
        return self.save(CategorySettingsSerializer, category, partial=True)

    def delete(self, request, pk):
        try:
            get_object_or_404(self.shop.categories, pk=pk).delete()
        except ProtectedError:
            raise ValidationError({"detail": "Move or delete this category's products first."})
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- CSV ------------------------------------------------------------------


class ImportView(OwnerView):
    """Checks a file and shows what it would do. Nothing is saved yet."""

    parser_classes = [MultiPartParser]

    def post(self, request):
        file = request.FILES.get("file")
        if not file:
            raise ValidationError({"detail": "Choose a CSV file."})
        try:
            text = decode(file.read(MAX_BYTES + 1))
            rows = read_products(self.shop, text)
        except BadFile as error:
            raise ValidationError({"detail": str(error)})
        request.session[IMPORT_KEY] = text
        good = [row for row in rows if not row.errors]
        return Response(
            {
                "to_add": sum(row.is_new for row in good),
                "to_update": sum(not row.is_new for row in good),
                "problems": [
                    {"line": r.line, "sku": r.sku, "name": r.name, "errors": r.errors}
                    for r in rows
                    if r.errors
                ][:200],
                "problem_count": len(rows) - len(good),
                "rows": [
                    {
                        "line": r.line,
                        "is_new": r.is_new,
                        "sku": r.sku,
                        "name": r.name,
                        "option": r.values.get("option", ""),
                        "category": r.values["category"],
                        "price": str(r.values["price"]),
                        "stock": r.values.get("stock"),
                    }
                    for r in good[:50]
                ],
            }
        )


class ImportConfirmView(OwnerView):
    def post(self, request):
        text = request.session.pop(IMPORT_KEY, "")
        if not text:
            raise ValidationError(
                {"detail": "That preview has expired. Please upload the file again."}
            )
        created, updated = save_products(self.shop, read_products(self.shop, text))
        jobs.send_stock_alerts(self.shop)
        return Response({"added": created, "updated": updated})


class ImportSampleView(APIView):
    def get(self, request):
        return FileResponse(
            SAMPLE_CSV.open("rb"), as_attachment=True, filename="sample-products.csv"
        )


class ExportView(OwnerView):
    filename = ""

    def write(self, file):
        raise NotImplementedError

    def get(self, request):
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="{self.filename}"'
        response.write("\ufeff")  # So Excel reads accents correctly.
        self.write(response)
        return response


class ProductExportView(ExportView):
    filename = "products.csv"

    def write(self, file):
        export_products(self.shop, file)


class OrderExportView(ExportView):
    filename = "orders.csv"

    def write(self, file):
        export_orders(self.shop, file)


# --- Orders ---------------------------------------------------------------


class OrdersView(OwnerView):
    def get(self, request):
        """Unfinished card payments aren't orders yet, so they are left out."""
        orders = self.shop.orders.exclude(status="pending").exclude(
            status="cancelled", payment_method="card", paid_at=None
        )
        params = request.query_params
        if params.get("status") == "to_ship":
            orders = orders.filter(status__in=["paid", "confirmed"])
        elif params.get("status") in Order.Status.values:
            orders = orders.filter(status=params["status"])
        if query := params.get("query"):
            orders = orders.filter(
                Q(number__icontains=query) | Q(full_name__icontains=query) | Q(email__icontains=query)
            )
        orders = orders.select_related("discount_code").prefetch_related("items__product")
        return self.page(orders, ManageOrderSerializer)


class OrderView(OwnerView):
    def get(self, request, number):
        order = get_object_or_404(self.shop.orders, number=number)
        return Response(ManageOrderSerializer(order).data)


class OrderActionView(OwnerView):
    def post(self, request, number, action):
        order = get_object_or_404(self.shop.orders, number=number)
        if action == "ship":
            serializer = ShipSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            checkout.ship(order, **serializer.validated_data)
        elif action == "deliver":
            checkout.deliver(order)
        elif action == "cancel":
            checkout.cancel(order)
        else:
            raise NotFound
        order.refresh_from_db()
        return Response(ManageOrderSerializer(order).data)


# --- Discounts and reviews ------------------------------------------------


class DiscountsView(OwnerView):
    def get(self, request):
        return Response(DiscountSerializer(self.shop.discounts.all(), many=True).data)

    def post(self, request):
        return self.save(DiscountSerializer, shop=self.shop)


class DiscountView(OwnerView):
    def patch(self, request, pk):
        discount = get_object_or_404(self.shop.discounts, pk=pk)
        return self.save(DiscountSerializer, discount, partial=True)

    def delete(self, request, pk):
        get_object_or_404(self.shop.discounts, pk=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ReviewsView(OwnerView):
    def get(self, request):
        reviews = Review.objects.filter(product__shop=self.shop).select_related("product", "user")
        return self.page(reviews, ReviewModerationSerializer)


class ReviewView(OwnerView):
    """The shop can reply to a review or hide it, but never change it."""

    def patch(self, request, pk):
        review = get_object_or_404(Review, pk=pk, product__shop=self.shop)
        return self.save(ReviewModerationSerializer, review, partial=True)


# --- Plan and payments ----------------------------------------------------


class SubscribeView(OwnerView):
    def post(self, request):
        return Response({"url": billing.subscribe(self.shop)})


class BillingPortalView(OwnerView):
    def post(self, request):
        return Response({"url": billing.portal(self.shop)})


class ConnectView(OwnerView):
    def post(self, request):
        return Response({"url": billing.connect(self.shop)})


class ConnectRefreshView(OwnerView):
    def post(self, request):
        billing.refresh_account(self.shop)
        return Response(ShopSettingsSerializer(self.shop).data)
