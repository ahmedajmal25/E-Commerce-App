import re

from django.utils.translation import gettext as _

from rest_framework import serializers

from aftersales.seller import sells_in_eu
from .models import AUTO_SKU, Category, Order, OrderItem, Product, Review, Shop, StockAlert
from .unit_price import content_text


def shown_sku(sku):
    """Hides codes we made up."""
    return "" if sku.startswith(AUTO_SKU) else sku


class ShopSerializer(serializers.ModelSerializer):
    logo = serializers.SerializerMethodField()
    eu_guarantee = serializers.SerializerMethodField()

    class Meta:
        model = Shop
        fields = [
            "name", "slug", "is_published", "tagline", "description", "logo", "accent", "theme",
            "announcement", "contact_email", "returns_policy", "currency", "tax_rate",
            "reduced_tax_rate", "small_business",
            "prices_include_tax", "shipping_fee", "free_shipping_over", "payment_methods",
            "language", "country", "ships_to", "shipping_fee_abroad", "offers_pickup",
            "pickup_address", "delivery_days_min", "delivery_days_max", "eu_guarantee",
        ]

    def get_eu_guarantee(self, shop):
        return sells_in_eu(shop)

    def get_logo(self, shop):
        return shop.logo.url if shop.logo else ""


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug", "icon"]


class ProductSerializer(serializers.ModelSerializer):
    category = CategorySerializer()
    image = serializers.CharField(source="picture")
    content = serializers.SerializerMethodField()
    unit_price = serializers.ReadOnlyField()
    sku = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id", "sku", "name", "slug", "price", "compare_at_price", "stock", "image", "category",
            "group", "option", "content", "unit_price", "rating",
        ]

    def get_sku(self, product):
        return shown_sku(product.sku)

    def get_content(self, product):
        return content_text(product.content_amount, product.content_unit)

    def get_rating(self, product):
        """Only filled in where the query worked it out, such as product lists."""
        average = getattr(product, "average_rating", None)
        return None if average is None else round(average, 1)


class SuggestionSerializer(ProductSerializer):
    """Just what a row under the search box shows."""

    class Meta(ProductSerializer.Meta):
        fields = [
            "id", "name", "slug", "price", "compare_at_price", "unit_price", "stock", "image",
            "category", "group",
        ]


class ProductDetailSerializer(ProductSerializer):
    class Meta(ProductSerializer.Meta):
        fields = [*ProductSerializer.Meta.fields, "description"]


class ReviewSerializer(serializers.ModelSerializer):
    author = serializers.CharField(source="user.display_name", read_only=True)
    is_mine = serializers.SerializerMethodField()
    is_verified = serializers.BooleanField(read_only=True, default=False)
    content = serializers.CharField(max_length=2000)

    class Meta:
        model = Review
        fields = [
            "id", "author", "is_mine", "is_verified", "rating", "content", "reply",
            "created_at", "edited_at",
        ]
        read_only_fields = ["reply", "created_at", "edited_at"]

    def get_is_mine(self, review):
        return review.user_id == self.context["request"].user.pk


class AddToCartSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=1000, default=1)


class QuantitySerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=1000)


class CheckoutSerializer(serializers.ModelSerializer):
    expected_total = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)

    class Meta:
        model = Order
        fields = [
            "email", "phone", "full_name", "pickup", "address", "city", "postal_code", "country", "note",
            "expected_total",
        ]  # fmt: skip

    def validate_phone(self, value):
        if value and not re.fullmatch(r"\+?[\d\s()/.-]+", value) or 0 < len(re.sub(r"\D", "", value)) < 6:
            raise serializers.ValidationError(_("Enter a phone number, such as +49 30 123456."))
        return value

    def validate(self, data):
        shop = self.context["shop"]
        if data.get("pickup"):
            if not shop.offers_pickup:
                raise serializers.ValidationError({"pickup": _("This shop has no pickup.")})
            return data | {"address": "", "city": "", "postal_code": "", "country": ""}
        missing = {
            name: _("This field is required.")
            for name in ["address", "city", "postal_code", "country"]
            if not data.get(name)
        }
        if missing:
            raise serializers.ValidationError(missing)
        if data["country"] not in shop.ships_to:
            raise serializers.ValidationError(
                {"country": _("This shop doesn't deliver to this country.")}
            )
        return data


class OrderItemSerializer(serializers.ModelSerializer):
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2)
    image = serializers.SerializerMethodField()
    slug = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = ["id", "name", "price", "quantity", "subtotal", "tax_rate", "image", "slug"]

    def get_image(self, item):
        return item.product.picture if item.product else ""

    def get_slug(self, item):
        return item.product.slug if item.product and item.product.is_active else None


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)
    status_label = serializers.CharField(read_only=True)
    tracking_url = serializers.CharField(source="tracking_link")
    pickup_address = serializers.CharField(source="shop.pickup_address")

    class Meta:
        model = Order
        fields = [
            "number", "status", "status_label", "payment_method", "currency", "subtotal",
            "discount", "shipping", "tax", "tax_included", "tax_lines", "small_business", "total", "note",
            "carrier_name", "tracking_number", "tracking_url", "shipped_at", "delivered_at", "refunded_at",
            "pickup", "pickup_address",
            "email", "phone", "full_name", "address", "city", "postal_code", "country",
            "created_at", "paid_at", "items",
        ]


class StockAlertSerializer(serializers.ModelSerializer):
    class Meta:
        model = StockAlert
        fields = ["email"]


class OrderLookupSerializer(serializers.Serializer):
    """Either the emailed key, or the email address the order was placed with."""

    key = serializers.CharField(max_length=40, required=False)
    email = serializers.EmailField(required=False)

    def validate(self, data):
        if not data:
            raise serializers.ValidationError({"email": _("Enter the email used for the order.")})
        return data
