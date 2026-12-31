"""The API behind the shop owner's dashboard."""

from contextlib import contextmanager
from dataclasses import asdict
from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Count, F, ProtectedError, Q, Sum
from django.db.models.functions import TruncDate
from django.http import FileResponse, HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from aftersales.seller import seller_warnings
from business import texts
from business.access import Role, current_shop, needed_role, require, work_on
from business.models import StockSettings
from business.stock import low_stock, note_edit, note_new
from business.times import shop_time

from . import billing, checkout, jobs
from .manage_serializers import (
    CategorySettingsSerializer,
    DiscountSerializer,
    ListChangesSerializer,
    ManageOrderSerializer,
    ProductSettingsSerializer,
    ReviewModerationSerializer,
    ShipSerializer,
    ShopSettingsSerializer,
    create_shop,
)
from .models import ListDraft, Order, OrderItem, Review, Shop, validate_shop_slug
from .pricing import money
from .product_list import (
    DEFAULT_CATEGORY,
    FIELDS,
    ProductList,
    export_orders,
    export_products,
    save_products,
)
from .serializers import shown_sku
from .shipping import CARRIERS, COUNTRIES
from .shop import preview_token
from .tables import MAX_BYTES, BadFile
from .unit_price import content_text

SAMPLE_CSV = Path(__file__).parent / "sample_data" / "products.csv"
DRAFT_KEY = "list_draft"


class OwnerView(APIView):
    """Everything below here is limited to the shop the signed-in person runs or
    works for. Next to the shop, `self.role` says what they are there."""

    permission_classes = [IsAuthenticated]
    # The least powerful role that may use this, or {method: role}.
    open_to = Role.OWNER

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        self.shop, self.role = current_shop(request)
        if self.shop is None:
            raise NotFound(_("You don't have a shop yet."))
        require(self.role, needed_role(self.open_to, request.method))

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
                "plan_price": settings.PLAN_PRICE,
                "plan_currency": settings.PLAN_CURRENCY,
                "trial_days": 14,
                "carriers": [
                    {"code": code, "name": name} for code, (name, _link) in CARRIERS.items()
                ],
                "countries": sorted(COUNTRIES),
                "demo_payments": settings.DEMO_PAYMENTS,
            }
        )


# --- Shop -----------------------------------------------------------------


class ManageShopView(OwnerView):
    open_to = {"GET": Role.HELPER, "PATCH": Role.MANAGER}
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
        work_on(request, create_shop(request.user, serializer))
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    def patch(self, request):
        on_delivery = self.shop.accepts_pay_on_delivery
        with transaction.atomic():
            response = self.save(ShopSettingsSerializer, self.shop, partial=True)
            if self.shop.accepts_pay_on_delivery != on_delivery:
                require(self.role, Role.OWNER, texts.OWNER_ONLY_PAYMENTS)
        return response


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
        problem = _("Another shop already uses this address.") if taken else ""
        return Response({"available": not taken, "problem": problem})


class PublishView(OwnerView):
    open_to = Role.MANAGER

    def post(self, request):
        publish = request.data.get("published") is True
        if not publish:
            require(self.role, Role.OWNER, texts.OWNER_ONLY_CLOSING)
        if publish and not self.shop.products.filter(is_active=True).exists():
            raise ValidationError({"detail": _("Add at least one product before you open.")})
        owner = self.shop.owner
        if publish and owner and not owner.email_confirmed_at:
            raise ValidationError(
                {
                    "detail": _("Confirm your email address before you open.")
                    if owner == request.user
                    else _("The owner has to confirm their email address before the shop can open.")
                }
            )
        self.shop.is_published = publish
        self.shop.save(update_fields=["is_published"])
        warnings = seller_warnings(self.shop) if publish else []
        return Response({**ShopSettingsSerializer(self.shop).data, "warnings": warnings})


class PreviewView(OwnerView):
    """A link that opens the shop before it's published. It works for a day."""

    open_to = Role.MANAGER

    def post(self, request):
        return Response({"url": f"{self.shop.url}/?preview={preview_token(self.shop)}"})


# --- Overview -------------------------------------------------------------


class OverviewView(OwnerView):
    """Helpers get the same answer, with null in place of every amount."""

    open_to = Role.HELPER

    def get(self, request):
        with shop_time(self.shop):
            return self.overview(request)

    def revenue(self, amount):
        return str(money(amount or 0)) if self.role.includes(Role.MANAGER) else None

    def overview(self, request):
        try:
            days = min(max(int(request.query_params.get("days", 30)), 1), 365)
        except ValueError:
            days = 30
        today = timezone.localdate()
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
            return {"revenue": self.revenue(row["revenue"]), "orders": row["orders"]}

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
                    "revenue": self.revenue(row.get("revenue")),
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
        return Response(
            {
                "days": days,
                "current": totals(recent),
                "previous": totals(before),
                "series": series,
                "best_sellers": [{**row, "revenue": self.revenue(row["revenue"])} for row in best],
                "low_stock": list(low_stock(self.shop).values("id", "name", "option", "stock")[:8]),
                "to_ship": self.shop.orders.filter(status__in=["paid", "confirmed"]).count(),
                "setup": {
                    "logo": bool(self.shop.logo),
                    "products": self.shop.products.exists(),
                    "payments": self.shop.stripe_ready
                    or self.shop.accepts_pay_on_delivery
                    or settings.DEMO_PAYMENTS,
                    "published": self.shop.is_published,
                    "legal": not seller_warnings(self.shop),
                },
            }
        )


# --- Products -------------------------------------------------------------


class ProductsView(OwnerView):
    open_to = {"GET": Role.HELPER, "POST": Role.MANAGER}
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
            products = products.filter(
                is_active=True, stock__lte=StockSettings.of(self.shop).low_stock_level
            )
        elif params.get("status") == "hidden":
            products = products.filter(is_active=False)
        elif params.get("status") == "no_description":
            products = products.filter(description="")
        return self.page(products, ProductSettingsSerializer)

    @transaction.atomic
    def post(self, request):
        response = self.save(ProductSettingsSerializer, shop=self.shop)
        note_new([self.shop.products.get(pk=response.data["id"])], request.user)
        return response


class ProductView(OwnerView):
    open_to = {"GET": Role.HELPER, "PATCH": Role.MANAGER, "DELETE": Role.MANAGER}
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def product(self, pk):
        return get_object_or_404(self.shop.products, pk=pk)

    def get(self, request, pk):
        product = self.product(pk)
        return Response(ProductSettingsSerializer(product, context={"shop": self.shop}).data)

    def patch(self, request, pk):
        with transaction.atomic():
            # Locked, so a sale made meanwhile isn't overwritten with an old stock number.
            product = get_object_or_404(self.shop.products.select_for_update(), pk=pk)
            stock = product.stock
            response = self.save(ProductSettingsSerializer, product, partial=True)
            note_edit(product, stock, request.user)
        jobs.send_stock_alerts(self.shop)
        return response

    def delete(self, request, pk):
        self.product(pk).delete()  # Past orders keep their own copy of the details.
        return Response(status=status.HTTP_204_NO_CONTENT)


class CategoriesView(OwnerView):
    open_to = {"GET": Role.HELPER, "POST": Role.MANAGER}

    def get(self, request):
        categories = self.shop.categories.annotate(product_count=Count("products"))
        return Response(CategorySettingsSerializer(categories, many=True).data)

    def post(self, request):
        return self.save(CategorySettingsSerializer, shop=self.shop)


class CategoryView(OwnerView):
    open_to = Role.MANAGER

    def patch(self, request, pk):
        category = get_object_or_404(self.shop.categories, pk=pk)
        return self.save(CategorySettingsSerializer, category, partial=True)

    def delete(self, request, pk):
        try:
            get_object_or_404(self.shop.categories, pk=pk).delete()
        except ProtectedError:
            raise ValidationError({"detail": _("Move or delete this category's products first.")})
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Product list ------------------------------------------------------------------


class ListView(APIView):
    """An uploaded product list, before it's saved. Open to everyone, so people can
    see their own shop before they sign up."""

    parser_classes = [JSONParser, MultiPartParser]

    def get_throttles(self):
        self.throttle_scope = "upload" if self.request.method == "POST" else "typing"
        return [ScopedRateThrottle()]

    def draft(self):
        return get_object_or_404(ListDraft, pk=self.request.session.get(DRAFT_KEY))

    def shop(self):
        """The shop it would be saved to. Helpers can look, like any visitor."""
        shop, role = current_shop(self.request)
        return shop if shop and role.includes(Role.MANAGER) else None

    def answer(self, products, status=200):
        return Response(preview(products, self.shop()), status=status)

    def get(self, request):
        return self.answer(ProductList(**self.draft().data))

    def post(self, request):
        file = request.FILES.get("file")
        if not file:
            raise ValidationError({"detail": _("Choose your product list.")})
        shop = self.shop()
        with reading_a_list():
            products = ProductList.read(
                file.read(MAX_BYTES + 1), file.name, shop.list_columns if shop else None
            )
            response = self.answer(products, status=201)
        ListDraft.objects.filter(pk=request.session.get(DRAFT_KEY)).delete()
        request.session[DRAFT_KEY] = ListDraft.objects.create(data=asdict(products)).pk
        return response

    def patch(self, request):
        draft = self.draft()
        products = ProductList(**draft.data)
        serializer = ListChangesSerializer(data=request.data, context={"products": products})
        serializer.is_valid(raise_exception=True)
        changes = serializer.validated_data
        products.mapping |= changes.get("mapping", {})
        products.default_stock = changes.get("default_stock", products.default_stock)
        with reading_a_list():
            response = self.answer(products)
        draft.data = asdict(products)
        draft.save()
        return response

    def delete(self, request):
        ListDraft.objects.filter(pk=request.session.pop(DRAFT_KEY, None)).delete()
        return Response(status=204)


@contextmanager
def reading_a_list():
    try:
        yield
    except BadFile as error:
        raise ValidationError({"detail": str(error)})


def preview(products, shop):
    rows = products.check(shop)
    good = [row for row in rows if not row.errors]
    bad = [row for row in rows if row.errors]
    return {
        "filename": products.filename,
        "columns": products.columns(),
        "fields": [
            {
                "name": field.name,
                "label": field.label,
                "required": field.required,
                "column": products.mapping.get(field.name),
            }
            for field in FIELDS
        ],
        "missing_fields": products.missing_fields(),
        "default_stock": products.default_stock,
        "currency": products.currency(),
        "vat_rates": products.vat_rates(),
        "suggested_theme": products.suggest_theme(good),
        "to_add": sum(row.is_new for row in good),
        "to_update": sum(not row.is_new for row in good),
        "not_in_list": len(products.not_in_list(shop, rows)) if shop and rows else 0,
        "problem_count": len(bad),
        "problems": [
            {"line": row.line, "sku": shown_sku(row.sku), "name": row.name, "errors": row.errors}
            for row in bad[:200]
        ],
        "categories": list(
            dict.fromkeys(row.values.get("category") or DEFAULT_CATEGORY for row in good)
        ),
        "rows": [
            {
                "line": row.line,
                "is_new": row.is_new,
                "sku": shown_sku(row.sku),
                "group": row.values.get("group", ""),
                "option": row.values.get("option", ""),
                "name": row.name,
                "category": row.values.get("category") or DEFAULT_CATEGORY,
                "description": row.values.get("description", ""),
                "price": str(row.values["price"]),
                "compare_at_price": str(row.values.get("compare_at_price") or "") or None,
                "stock": row.values.get("stock"),
                "image": row.values.get("image_url", ""),
                "reduced_vat": row.values.get("reduced_vat"),
                "content": content_text(
                    row.values.get("content_amount"), row.values.get("content_unit")
                ),
            }
            for row in good[:50]
        ],
    }


class ImportConfirmView(OwnerView):
    open_to = Role.MANAGER

    @transaction.atomic
    def post(self, request):
        draft = (
            ListDraft.objects.select_for_update()
            .filter(pk=request.session.get(DRAFT_KEY))
            .first()
        )
        if draft is None:
            raise ValidationError({"detail": _("This list has expired. Please upload it again.")})
        products = ProductList(**draft.data)
        if products.missing_fields():
            raise ValidationError({"detail": _("Choose the name and price columns first.")})
        with reading_a_list():
            rows = products.check(self.shop)
        hide = products.not_in_list(self.shop, rows) if request.data.get("hide_missing") is True else []
        added, updated, hidden = save_products(self.shop, rows, hide, request.user)
        self.shop.list_columns = products.remember()
        if self.shop.reduced_tax_rate is None:
            self.shop.reduced_tax_rate = products.new_reduced_rate(self.shop)
        self.shop.save(update_fields=["list_columns", "reduced_tax_rate"])
        draft.delete()
        del request.session[DRAFT_KEY]
        transaction.on_commit(lambda: jobs.send_stock_alerts(self.shop))
        return Response({"added": added, "updated": updated, "hidden": hidden})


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
    open_to = Role.MANAGER
    filename = "products.csv"

    def write(self, file):
        export_products(self.shop, file)


class OrderExportView(ExportView):
    """All orders, or with ?status=to_ship only the parcels that have to go out."""

    open_to = Role.HELPER  # But the full list shows revenue, so not that one.
    filename = "orders.csv"

    def write(self, file):
        orders = self.shop.orders.all()
        if self.request.query_params.get("status") == "to_ship":
            orders = orders.filter(status__in=["paid", "confirmed"], pickup=False)
        else:
            require(self.role, Role.MANAGER)
        export_orders(orders, file)


# --- Orders ---------------------------------------------------------------


class OrdersView(OwnerView):
    open_to = Role.HELPER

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
                Q(number__icontains=query)
                | Q(full_name__icontains=query)
                | Q(email__icontains=query)
                | Q(phone__icontains=query)
            )
        orders = orders.select_related("discount_code", "offline_sale").prefetch_related("items__product")
        return self.page(orders, ManageOrderSerializer)


class OrderView(OwnerView):
    open_to = Role.HELPER

    def get(self, request, number):
        order = get_object_or_404(self.shop.orders, number=number)
        return Response(ManageOrderSerializer(order).data)


class OrderActionView(OwnerView):
    open_to = Role.HELPER

    def post(self, request, number, action):
        order = get_object_or_404(self.shop.orders, number=number)
        if action == "ship":
            serializer = ShipSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            checkout.ship(order, **serializer.validated_data, by=request.user)
        elif action == "deliver":
            checkout.deliver(order, request.user)
        elif action == "cancel":
            if order.paid_at:  # Cancelling gives the money back.
                require(self.role, Role.MANAGER)
            checkout.cancel(order, request.user)
        else:
            raise NotFound
        order.refresh_from_db()
        return Response(ManageOrderSerializer(order).data)


# --- Discounts and reviews ------------------------------------------------


class DiscountsView(OwnerView):
    open_to = Role.MANAGER

    def get(self, request):
        return Response(DiscountSerializer(self.shop.discounts.all(), many=True).data)

    def post(self, request):
        return self.save(DiscountSerializer, shop=self.shop)


class DiscountView(OwnerView):
    open_to = Role.MANAGER

    def patch(self, request, pk):
        discount = get_object_or_404(self.shop.discounts, pk=pk)
        return self.save(DiscountSerializer, discount, partial=True)

    def delete(self, request, pk):
        get_object_or_404(self.shop.discounts, pk=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ReviewsView(OwnerView):
    open_to = Role.MANAGER

    def get(self, request):
        reviews = Review.objects.filter(product__shop=self.shop).select_related("product", "user")
        return self.page(reviews, ReviewModerationSerializer)


class ReviewView(OwnerView):
    """The shop can reply to a review or hide it, but never change it."""

    open_to = Role.MANAGER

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
