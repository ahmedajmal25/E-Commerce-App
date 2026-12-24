from rest_framework import serializers

from .models import Category, Order, OrderItem, Product, Review, Shop


class ShopSerializer(serializers.ModelSerializer):
    logo = serializers.SerializerMethodField()

    class Meta:
        model = Shop
        fields = ["name", "tagline", "description", "logo", "currency", "tax_rate"]

    def get_logo(self, shop):
        return shop.logo.url if shop.logo else ""


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug", "icon"]


class ProductSerializer(serializers.ModelSerializer):
    category = CategorySerializer()
    image = serializers.CharField(source="picture")

    class Meta:
        model = Product
        fields = ["id", "name", "slug", "price", "stock", "image", "category"]


class ProductDetailSerializer(ProductSerializer):
    class Meta(ProductSerializer.Meta):
        fields = [*ProductSerializer.Meta.fields, "sku", "description"]


class ReviewSerializer(serializers.ModelSerializer):
    author = serializers.CharField(source="user.display_name", read_only=True)
    is_mine = serializers.SerializerMethodField()
    content = serializers.CharField(max_length=2000)

    class Meta:
        model = Review
        fields = ["id", "author", "is_mine", "rating", "content", "created_at", "edited_at"]
        read_only_fields = ["created_at", "edited_at"]

    def get_is_mine(self, review):
        return review.user_id == self.context["request"].user.pk


class AddToCartSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=1000, default=1)


class QuantitySerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=1000)


class CheckoutSerializer(serializers.ModelSerializer):
    class Meta:
        model = Order
        fields = ["full_name", "address", "city", "postal_code", "country"]


class OrderItemSerializer(serializers.ModelSerializer):
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2)
    image = serializers.SerializerMethodField()
    slug = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = ["id", "name", "price", "quantity", "subtotal", "image", "slug"]

    def get_image(self, item):
        return item.product.picture if item.product else ""

    def get_slug(self, item):
        return item.product.slug if item.product and item.product.is_active else None


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)
    status_label = serializers.CharField(source="get_status_display")

    class Meta:
        model = Order
        fields = [
            "number", "status", "status_label", "currency", "subtotal", "tax", "total",
            "email", "full_name", "address", "city", "postal_code", "country",
            "created_at", "paid_at", "items",
        ]
