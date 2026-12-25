"""For whoever runs the platform. Shop owners use the dashboard instead."""

from django.contrib import admin

from business.stock import note_edit, note_new

from .models import Category, DiscountCode, Order, OrderItem, Product, Review, Shop

admin.site.site_header = "Platform admin"
admin.site.site_title = "Platform admin"


@admin.register(Shop)
class ShopAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "owner", "is_published", "plan", "trial_ends_at"]
    list_filter = ["plan", "is_published"]
    search_fields = ["name", "slug", "owner__email"]
    autocomplete_fields = ["owner"]
    prepopulated_fields = {"slug": ["name"]}
    # Changed at /admin on the platform itself, which keeps a log.
    readonly_fields = ["plan", "trial_ends_at"]


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "shop", "icon"]
    list_filter = ["shop"]


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "option", "shop", "sku", "category", "price", "stock", "is_active", "is_featured"]
    list_editable = ["price", "stock", "is_active", "is_featured"]
    list_filter = ["shop", "is_active", "is_featured"]
    search_fields = ["name", "sku"]
    list_select_related = ["category", "shop"]

    def save_model(self, request, product, form, change):
        super().save_model(request, product, form, change)
        if change:
            note_edit(product, form.initial.get("stock", product.stock), request.user)
        else:
            note_new([product], request.user)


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
    list_display = ["number", "shop", "full_name", "status", "total", "currency", "created_at"]
    list_filter = ["status", "shop"]
    search_fields = ["number", "email", "full_name"]
    date_hierarchy = "created_at"
    inlines = [OrderItemInline]
    readonly_fields = [
        "shop", "user", "number", "status", "payment_method", "currency", "subtotal", "discount",
        "shipping", "tax", "total", "stripe_account_id", "stripe_session_id", "stripe_payment_id",
        "created_at", "paid_at", "shipped_at", "refunded_at",
    ]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(DiscountCode)
class DiscountCodeAdmin(admin.ModelAdmin):
    list_display = ["code", "shop", "kind", "value", "used", "is_active"]
    list_filter = ["shop"]
