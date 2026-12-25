from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils.translation import gettext as _
from rest_framework import serializers

from operations.serializers import SuspensionSerializer

from .models import Category, DiscountCode, Order, Product, Review, Shop, validate_shop_slug
from .product_list import FIELD_NAMES
from .serializers import OrderSerializer
from .shipping import CARRIERS, OTHER
from .vat import starting_settings


def check_image(image):
    if image and image.size > settings.MAX_IMAGE_BYTES:
        raise serializers.ValidationError(_("Choose an image smaller than 5 MB."))
    return image


class ShopSettingsSerializer(serializers.ModelSerializer):
    logo = serializers.ImageField(required=False, allow_null=True, validators=[check_image])
    plan_label = serializers.CharField(source="get_plan_display", read_only=True)
    suspension = SuspensionSerializer(read_only=True, default=None)

    class Meta:
        model = Shop
        fields = [
            "name", "slug", "url", "is_published", "tagline", "description", "logo", "accent", "theme",
            "announcement", "contact_email", "returns_policy", "currency", "tax_rate",
            "reduced_tax_rate", "small_business", "prices_include_tax", "shipping_fee", "free_shipping_over", "accepts_pay_on_delivery",
            "language", "country", "ships_abroad_to", "ships_to", "shipping_fee_abroad",
            "offers_pickup", "pickup_address", "delivery_days_min", "delivery_days_max",
            "payment_methods", "stripe_account_id", "stripe_ready", "plan", "plan_label",
            "plan_is_current", "trial_ends_at", "suspension",
        ]  # fmt: skip
        read_only_fields = [
            "is_published", "ships_to", "stripe_account_id", "stripe_ready", "plan", "trial_ends_at",
        ]  # fmt: skip
        # Uniqueness is checked below, to give a clearer message.
        extra_kwargs = {"slug": {"validators": [validate_shop_slug]}}

    def validate_name(self, value):
        return " ".join(value.split())

    def validate_slug(self, value):
        if self.instance and value != self.instance.slug:
            raise serializers.ValidationError(_("The address can't be changed after setup."))
        if not self.instance and Shop.objects.filter(slug=value).exists():
            raise serializers.ValidationError(_("Another shop already uses this address."))
        return value

    def validate(self, data):
        def value(name):
            return data.get(name, getattr(self.instance, name, None))

        if value("offers_pickup") and not value("pickup_address"):
            raise serializers.ValidationError(
                {"pickup_address": _("Say where customers can collect their order.")}
            )
        first, last = value("delivery_days_min"), value("delivery_days_max")
        if first is not None and last is not None and first > last:
            raise serializers.ValidationError(
                {"delivery_days_max": _("This should be at least the first number.")}
            )
        reduced = value("reduced_tax_rate")
        if reduced is not None and reduced > (value("tax_rate") or 0) and "reduced_tax_rate" in data:
            raise serializers.ValidationError(
                {"reduced_tax_rate": _("This should be lower than the normal rate.")}
            )
        return data

    def validate_currency(self, value):
        if self.instance and value != self.instance.currency and self.instance.orders.exists():
            raise serializers.ValidationError(_("The currency can't change once you have orders."))
        return value


class CategorySettingsSerializer(serializers.ModelSerializer):
    product_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "icon", "reduced_vat", "product_count"]
        read_only_fields = ["slug"]

    def validate_name(self, value):
        value = " ".join(value.split())
        others = self.context["shop"].categories.filter(name__iexact=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError(_("You already have this category."))
        return value


class ProductSettingsSerializer(serializers.ModelSerializer):
    image = serializers.ImageField(required=False, allow_null=True, validators=[check_image])
    picture = serializers.CharField(read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    unit_price = serializers.ReadOnlyField()

    class Meta:
        model = Product
        fields = [
            "id", "sku", "name", "slug", "description", "category", "category_name", "price",
            "compare_at_price", "reduced_vat", "content_amount", "content_unit", "unit_price", "stock",
            "group", "option", "image", "image_url", "picture",
            "is_active", "is_featured", "created_at", "updated_at",
        ]  # fmt: skip
        read_only_fields = ["slug"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["category"].queryset = self.context["shop"].categories.all()

    def validate_sku(self, value):
        others = self.context["shop"].products.filter(sku=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError(_("Another product already uses this SKU."))
        return value

    def validate(self, data):
        def value(name):
            return data.get(name, getattr(self.instance, name, None))

        before = value("compare_at_price")
        if before is not None and before <= value("price"):
            raise serializers.ValidationError(
                {"compare_at_price": _("This should be higher than the price.")}
            )
        if bool(value("content_amount")) != bool(value("content_unit")):
            raise serializers.ValidationError(
                {"content_amount": _("Enter an amount and a unit, such as 500 g.")}
            )
        if value("group") and not value("option"):
            raise serializers.ValidationError({"option": _("Name this option, such as “Large”.")})
        if "is_active" in data:
            data["hidden_by_list"] = False  # The owner decided, so lists leave it alone.
        return data


class ListChangesSerializer(serializers.Serializer):
    mapping = serializers.DictField(
        child=serializers.IntegerField(min_value=0, allow_null=True), required=False
    )
    default_stock = serializers.IntegerField(min_value=0, max_value=100000, required=False)

    def validate_mapping(self, mapping):
        products = self.context["products"]
        if not mapping.keys() <= FIELD_NAMES or any(
            index is not None and index >= len(products.headers) for index in mapping.values()
        ):
            raise serializers.ValidationError(_("Choose one of the columns in your list."))
        used = [i for i in (products.mapping | mapping).values() if i is not None]
        if len(set(used)) != len(used):
            raise serializers.ValidationError(_("Each column can only be used once."))
        return mapping


class ManageOrderSerializer(OrderSerializer):
    class Meta(OrderSerializer.Meta):
        fields = [*OrderSerializer.Meta.fields, "payment_label", "discount_code", "carrier", "language", "place", "phone"]

    payment_label = serializers.CharField(read_only=True)
    discount_code = serializers.CharField(source="discount_code.code", default=None)
    # Where staff took the order. Empty for orders from the online shop.
    place = serializers.CharField(source="offline_sale.place", default="")
    phone = serializers.CharField(source="offline_sale.phone", default="")


class ShipSerializer(serializers.ModelSerializer):
    class Meta:
        model = Order
        fields = ["carrier", "tracking_number", "tracking_url"]

    def validate_carrier(self, value):
        if value and value != OTHER and value not in CARRIERS:
            raise serializers.ValidationError(_("Choose a carrier from the list."))
        return value

    def validate_tracking_number(self, value):
        return "".join(value.split())  # People paste them with spaces.


class DiscountSerializer(serializers.ModelSerializer):
    class Meta:
        model = DiscountCode
        fields = [
            "id", "code", "kind", "value", "minimum_spend", "max_uses", "used", "expires_at",
            "is_active",
        ]  # fmt: skip
        read_only_fields = ["used"]

    def validate_code(self, value):
        value = value.strip().upper()
        if not value.replace("-", "").replace("_", "").isalnum():
            raise serializers.ValidationError(_("Use only letters, numbers, - and _."))
        others = self.context["shop"].discounts.filter(code=value)
        if self.instance:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError(_("You already have this code."))
        return value

    def validate(self, data):
        kind = data.get("kind", getattr(self.instance, "kind", None))
        value = data.get("value", getattr(self.instance, "value", 0))
        if kind == DiscountCode.Kind.PERCENT and value > 100:
            raise serializers.ValidationError({"value": _("A percentage can't be more than 100.")})
        return data


class ReviewModerationSerializer(serializers.ModelSerializer):
    author = serializers.CharField(source="user.display_name", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    product_slug = serializers.CharField(source="product.slug", read_only=True)

    class Meta:
        model = Review
        fields = [
            "id", "author", "product_name", "product_slug", "rating", "content", "reply",
            "is_hidden", "created_at",
        ]  # fmt: skip
        read_only_fields = ["rating", "content", "created_at"]


@transaction.atomic
def create_shop(owner, serializer):
    """One shop per account; the lock stops a double click from making two."""
    get_user_model().objects.select_for_update().get(pk=owner.pk)
    if Shop.objects.filter(owner=owner).exists():
        raise serializers.ValidationError({"detail": _("You already have a shop.")})
    return serializer.save(
        owner=owner,
        contact_email=serializer.validated_data.get("contact_email") or owner.email,
        **starting_settings(serializer.validated_data),
    )
