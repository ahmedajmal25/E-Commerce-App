import stripe
from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Avg, Count, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from rest_framework import generics, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import checkout
from .cart import add_to_cart, check_stock, find_cart, get_or_create_cart
from .models import CartItem, Order, Product, Review, WishlistItem
from .serializers import (
    AddToCartSerializer,
    CategorySerializer,
    CheckoutSerializer,
    OrderSerializer,
    ProductDetailSerializer,
    ProductSerializer,
    QuantitySerializer,
    ReviewSerializer,
    ShopSerializer,
)
from .shop import get_current_shop


class ProductPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = "page_size"
    max_page_size = 48


def visible_products(request):
    return Product.objects.filter(
        shop=get_current_shop(request), is_active=True
    ).select_related("category")


# --- Catalogue ------------------------------------------------------------


class ShopView(APIView):
    def get(self, request):
        return Response(ShopSerializer(get_current_shop(request)).data)


class CategoryListView(generics.ListAPIView):
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        """Only categories that have something to show."""
        return (
            get_current_shop(self.request)
            .categories.filter(products__is_active=True)
            .distinct()
        )


class ProductListView(generics.ListAPIView):
    serializer_class = ProductSerializer
    pagination_class = ProductPagination

    def get_queryset(self):
        products = visible_products(self.request)
        params = self.request.query_params
        for word in params.get("query", "")[:200].split():
            products = products.filter(
                Q(name__icontains=word)
                | Q(description__icontains=word)
                | Q(category__name__icontains=word)
            )
        if category := params.get("category"):
            products = products.filter(category__slug=category)
        if exclude := params.get("exclude"):
            products = products.exclude(slug=exclude)
        if params.get("featured") == "true":
            products = products.filter(is_featured=True)
        return products


class ProductDetailView(APIView):
    def get(self, request, slug):
        product = get_object_or_404(visible_products(request), slug=slug)
        summary = product.reviews.aggregate(average=Avg("rating"), count=Count("id"))
        counts = dict(product.reviews.order_by().values_list("rating").annotate(Count("id")))
        return Response(
            {
                **ProductDetailSerializer(product).data,
                "rating": {
                    "average": round(summary["average"] or 0, 1),
                    "count": summary["count"],
                    "breakdown": {str(star): counts.get(star, 0) for star in range(5, 0, -1)},
                },
            }
        )


# --- Reviews --------------------------------------------------------------


class ReviewListView(APIView):
    def get_permissions(self):
        return [] if self.request.method == "GET" else [IsAuthenticated()]

    def get(self, request, slug):
        product = get_object_or_404(visible_products(request), slug=slug)
        reviews = product.reviews.select_related("user")[:100]
        return Response(ReviewSerializer(reviews, many=True, context={"request": request}).data)

    def post(self, request, slug):
        product = get_object_or_404(visible_products(request), slug=slug)
        serializer = ReviewSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                serializer.save(product=product, user=request.user)
        except IntegrityError:
            raise ValidationError({"detail": "You have already reviewed this product."})
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class ReviewDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        review = get_object_or_404(Review, pk=pk, user=request.user)
        serializer = ReviewSerializer(
            review, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(edited_at=timezone.now())
        return Response(serializer.data)

    def delete(self, request, pk):
        get_object_or_404(Review, pk=pk, user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Cart -----------------------------------------------------------------


def cart_response(request, cart):
    items = list(cart.items.select_related("product__category")) if cart else []
    shop = get_current_shop(request)
    subtotal = sum(item.product.price * item.quantity for item in items)
    return Response(
        {
            "items": [
                {
                    "id": item.pk,
                    "quantity": item.quantity,
                    "subtotal": str(item.product.price * item.quantity),
                    "available": item.product.is_active and item.product.stock >= item.quantity,
                    "product": ProductSerializer(item.product).data,
                }
                for item in items
            ],
            "count": sum(item.quantity for item in items),
            **{key: str(value) for key, value in shop.totals(subtotal).items()},
        }
    )


class CartView(APIView):
    def get(self, request):
        return cart_response(request, find_cart(request))


class CartItemListView(APIView):
    def post(self, request):
        serializer = AddToCartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = get_object_or_404(
            visible_products(request), pk=serializer.validated_data["product_id"]
        )
        check_stock(product, serializer.validated_data["quantity"])
        cart = get_or_create_cart(request)
        add_to_cart(cart, product, serializer.validated_data["quantity"])
        return cart_response(request, cart)


class CartItemView(APIView):
    def get_item(self, request, pk):
        cart = find_cart(request)
        if not cart:
            raise NotFound
        return get_object_or_404(CartItem.objects.select_related("product"), pk=pk, cart=cart)

    def patch(self, request, pk):
        item = self.get_item(request, pk)
        serializer = QuantitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        quantity = serializer.validated_data["quantity"]
        if quantity > item.quantity:  # Reducing is always allowed.
            check_stock(item.product, quantity)
        item.quantity = quantity
        item.save(update_fields=["quantity"])
        return cart_response(request, item.cart)

    def delete(self, request, pk):
        item = self.get_item(request, pk)
        cart = item.cart
        item.delete()
        return cart_response(request, cart)


# --- Wishlist -------------------------------------------------------------


class WishlistView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        products = visible_products(request).filter(wishlistitem__user=request.user)
        products = products.order_by("-wishlistitem__created_at")
        return Response(ProductSerializer(products, many=True).data)

    def post(self, request):
        serializer = AddToCartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = get_object_or_404(
            visible_products(request), pk=serializer.validated_data["product_id"]
        )
        WishlistItem.objects.get_or_create(user=request.user, product=product)
        return Response(status=status.HTTP_204_NO_CONTENT)


class WishlistItemView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, product_id):
        WishlistItem.objects.filter(user=request.user, product=product_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Orders and payment ---------------------------------------------------


class CheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order, url = checkout.start_checkout(
            request.user, get_current_shop(request), serializer.validated_data
        )
        return Response({"number": order.number, "url": url}, status=status.HTTP_201_CREATED)


class OrderListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = (
            request.user.orders.filter(shop=get_current_shop(request))
            .exclude(status=Order.Status.CANCELLED, paid_at=None)
            .prefetch_related("items__product")[:100]
        )
        return Response(OrderSerializer(orders, many=True).data)


class OrderDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, number):
        order = get_object_or_404(Order, number=number, user=request.user)
        return Response(OrderSerializer(order).data)


class OrderRefreshView(APIView):
    """Called when the shopper returns from Stripe, in case the webhook is late."""

    permission_classes = [IsAuthenticated]

    def post(self, request, number):
        order = get_object_or_404(Order, number=number, user=request.user)
        checkout.refresh_payment(order)
        order.refresh_from_db()
        return Response(OrderSerializer(order).data)


class DemoPaymentView(APIView):
    """Stands in for Stripe during local development. Never on in production."""

    permission_classes = [IsAuthenticated]

    def post(self, request, number):
        if not settings.DEMO_PAYMENTS:
            raise NotFound
        order = get_object_or_404(
            Order, number=number, user=request.user, status=Order.Status.PENDING
        )
        checkout.mark_paid(order)
        order.refresh_from_db()
        return Response(OrderSerializer(order).data)


@csrf_exempt  # Stripe signs each request instead.
@require_POST
def stripe_webhook(request):
    if not settings.STRIPE_SECRET_KEY or not settings.STRIPE_WEBHOOK_SECRET:
        return HttpResponse(status=404)
    try:
        event = stripe.Webhook.construct_event(
            request.body,
            request.headers.get("Stripe-Signature", ""),
            settings.STRIPE_WEBHOOK_SECRET,
        )
    except (ValueError, stripe.SignatureVerificationError):
        return HttpResponse(status=400)

    if event.type in {"checkout.session.completed", "checkout.session.expired"}:
        session = event.data.object
        order = Order.objects.filter(number=session.client_reference_id).first()
        if order and event.type == "checkout.session.expired":
            checkout.cancel_unpaid(order)
        elif order and session.payment_status == "paid":
            checkout.mark_paid(order)
    return HttpResponse(status=200)
