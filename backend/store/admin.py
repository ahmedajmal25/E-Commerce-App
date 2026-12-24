from pathlib import Path

from django import forms
from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.http import FileResponse, HttpResponseRedirect
from django.template.response import TemplateResponse
from django.urls import path, reverse

from .csv_import import BadFile, decode, read_products, save_products
from .models import Category, Order, OrderItem, Product, Review, Shop, return_stock
from .shop import get_current_shop

admin.site.site_header = "Store admin"
admin.site.site_title = "Store admin"

SAMPLE_CSV = Path(__file__).parent / "sample_data" / "products.csv"


@admin.register(Shop)
class ShopAdmin(admin.ModelAdmin):
    list_display = ["name", "currency", "tax_rate"]
    prepopulated_fields = {"slug": ["name"]}

    def has_add_permission(self, request):
        # The storefront serves a single shop for now.
        return super().has_add_permission(request) and not Shop.objects.exists()


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "icon"]


class CsvUploadForm(forms.Form):
    file = forms.FileField(
        label="CSV file", widget=forms.FileInput(attrs={"accept": ".csv,text/csv"})
    )


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    change_list_template = "admin/store/product/change_list.html"
    list_display = ["name", "sku", "category", "price", "stock", "is_active", "is_featured"]
    list_editable = ["price", "stock", "is_active", "is_featured"]
    list_filter = ["is_active", "is_featured", "category"]
    search_fields = ["name", "sku"]
    list_select_related = ["category"]

    def get_urls(self):
        view = self.admin_site.admin_view
        return [
            path("import/", view(self.import_view), name="store_product_import"),
            path("import/sample/", view(self.sample_view), name="store_product_import_sample"),
            *super().get_urls(),
        ]

    def sample_view(self, request):
        return FileResponse(
            open(SAMPLE_CSV, "rb"), as_attachment=True, filename="sample-products.csv"
        )

    def import_view(self, request):
        """Step 1 uploads and checks the file; step 2 saves it."""
        if not (self.has_add_permission(request) and self.has_change_permission(request)):
            raise PermissionDenied
        shop = get_current_shop(request)
        form, rows, text = CsvUploadForm(), None, ""

        if request.method == "POST":
            confirming = "confirm" in request.POST
            try:
                if confirming:
                    text = request.session.pop("csv_import", "")
                    if not text:
                        raise BadFile("That preview has expired. Please upload the file again.")
                    created, updated = save_products(shop, read_products(shop, text))
                    messages.success(
                        request, f"Import finished: {created} added, {updated} updated."
                    )
                    return HttpResponseRedirect(reverse("admin:store_product_changelist"))

                form = CsvUploadForm(request.POST, request.FILES)
                if form.is_valid():
                    text = decode(form.cleaned_data["file"].read())
                    rows = read_products(shop, text)
                    request.session["csv_import"] = text
            except BadFile as error:
                messages.error(request, str(error))

        good = [row for row in rows or [] if not row.errors]
        context = {
            **self.admin_site.each_context(request),
            "opts": self.model._meta,
            "title": "Import products",
            "form": form,
            "rows": rows,
            "bad_rows": [row for row in rows or [] if row.errors],
            "good_rows": good[:50],
            "good_count": len(good),
            "new_count": sum(row.is_new for row in good),
            "update_count": sum(not row.is_new for row in good),
        }
        return TemplateResponse(request, "admin/store/product/import.html", context)


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ["product", "user", "rating", "created_at"]
    list_filter = ["rating"]
    list_select_related = ["product", "user"]


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    fields = readonly_fields = ["name", "price", "quantity", "subtotal"]
    extra = 0
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["number", "full_name", "status", "total", "currency", "created_at"]
    list_filter = ["status"]
    search_fields = ["number", "email", "full_name"]
    date_hierarchy = "created_at"
    inlines = [OrderItemInline]
    actions = ["mark_shipped", "mark_delivered", "cancel_paid"]
    readonly_fields = [
        "shop", "user", "number", "status", "currency", "subtotal", "tax", "total",
        "stripe_session_id", "created_at", "paid_at",
    ]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def _move(self, request, queryset, before, after):
        ids = list(queryset.values_list("pk", flat=True))
        count = Order.objects.filter(pk__in=ids, status=before).update(status=after)
        skipped = len(ids) - count
        self.message_user(request, f"{count} order(s) marked {after.label.lower()}.")
        if skipped > 0:
            self.message_user(
                request, f"{skipped} skipped: not {before.label.lower()}.", messages.WARNING
            )

    @admin.action(description="Mark as shipped", permissions=["change"])
    def mark_shipped(self, request, queryset):
        self._move(request, queryset, Order.Status.PAID, Order.Status.SHIPPED)

    @admin.action(description="Mark as delivered", permissions=["change"])
    def mark_delivered(self, request, queryset):
        self._move(request, queryset, Order.Status.SHIPPED, Order.Status.DELIVERED)

    @admin.action(description="Cancel paid orders and return stock", permissions=["change"])
    def cancel_paid(self, request, queryset):
        count = 0
        with transaction.atomic():
            for order in queryset.select_for_update().filter(status=Order.Status.PAID):
                order.status = Order.Status.CANCELLED
                order.save(update_fields=["status"])
                return_stock(order.items.all())
                count += 1
        self.message_user(
            request,
            f"{count} paid order(s) cancelled. Refund the customer in Stripe; that isn't automatic.",
            messages.WARNING,
        )
