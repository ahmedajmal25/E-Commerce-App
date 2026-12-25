import secrets

import stripe
from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Avg, Case, Count, Exists, F, Min, OuterRef, Q, When
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.translation import gettext as _
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST
from rest_framework import generics, status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from aftersales import refunds

from . import billing, checkout
from .cart import add_to_cart, check_stock, find_cart, get_or_create_cart
from .formats import language
from .models import AUTO_SKU, CartItem, Category, Order, OrderItem, Product, Review, StockAlert, WishlistItem
from .pricing import calculate
from .serializers import (
    AddToCartSerializer,
    CategorySerializer,
    CheckoutSerializer,
    OrderLookupSerializer,
    OrderSerializer,
    ProductDetailSerializer,
    ProductSerializer,
    QuantitySerializer,
    ReviewSerializer,
    ShopSerializer,
    StockAlertSerializer,
    SuggestionSerializer,
)
from .shop import find_shop, get_current_shop, is_previewing


class ProductPagination(PageNumberPagination):
    page_size = 12
    page_size_query_param = "page_size"
    max_page_size = 48


def visible_products(request):
    return Product.objects.filter(
        shop=get_current_shop(request), is_active=True
    ).select_related("category")


def with_siblings(product):
    """The product and every other option in its group."""
    if not product.group:
        return Product.objects.filter(pk=product.pk)
    return Product.objects.filter(shop=product.shop_id, group=product.group, is_active=True)


def search(products, query):
    """The products that have every word of the query somewhere."""
    for word in query[:200].split():
        products = products.filter(
            Q(name__icontains=word)
            | Q(option__icontains=word)
            | Q(sku__icontains=word) & ~Q(sku__startswith=AUTO_SKU)
            | Q(description__icontains=word)
            | Q(category__name__icontains=word)
        )
    return products


def one_per_group(products):
    """Shows each group once, using its first option that matched."""
    first = products.exclude(group="").order_by().values("group").annotate(first=Min("pk"))
    return products.filter(Q(group="") | Q(pk__in=first.values("first")))


def starting_first(text):
    """Sorts names that start with the text before names that contain it, then the rest."""
    return Case(When(name__istartswith=text, then=0), When(name__icontains=text, then=1), default=2)


# --- Catalogue ------------------------------------------------------------


class ShopView(APIView):
    """Also answers for unpublished shops, so the storefront can say "opening soon"."""

    def get(self, request):
        shop = find_shop(request)
        if shop is None:
            raise NotFound(_("There is no shop at this address."))
        if shop.is_open or is_previewing(request, shop):
            return Response({**ShopSerializer(shop).data, "is_open": True})
        # With orders out there, the storefront still needs enough to show them.
        service = ShopSerializer(shop).data if shop.orders.exists() else None
        return Response(
            {
                "service": service,
                "name": shop.name,
                "accent": shop.accent,
                "theme": shop.theme,
                "language": shop.language,
                "logo": shop.logo.url if shop.logo else "",
                "is_open": False,
                "is_suspended": hasattr(shop, "suspension"),
            }
        )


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
    sorting = {
        "newest": ["-created_at", "-pk"],
        "price": ["price", "pk"],
        "-price": ["-price", "pk"],
        "rating": [F("average_rating").desc(nulls_last=True), "-pk"],
        "name": ["name", "pk"],
    }

    def get_queryset(self):
        params = self.request.query_params
        products = search(visible_products(self.request), params.get("query", ""))
        if category := params.get("category"):
            products = products.filter(category__slug=category)
        if exclude := params.get("exclude"):
            hidden = visible_products(self.request).filter(slug=exclude).first()
            if hidden:
                products = products.exclude(pk__in=with_siblings(hidden).values("pk"))
        if params.get("featured") == "true":
            products = products.filter(is_featured=True)
        if params.get("in_stock") == "true":
            products = products.filter(stock__gt=0)
        if params.get("on_sale") == "true":
            products = products.filter(compare_at_price__isnull=False)

        products = one_per_group(products).annotate(
            average_rating=Avg("reviews__rating", filter=Q(reviews__is_hidden=False))
        )
        return products.order_by(*self.sorting.get(params.get("sort"), self.sorting["newest"]))


class SuggestionView(APIView):
    """What the search box offers while someone types."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "suggest"

    def get(self, request):
        query = " ".join(request.query_params.get("query", "")[:200].split())
        if len(query) < 2:
            return Response({"categories": [], "products": []})
        visible = visible_products(request)
        products = one_per_group(search(visible, query))
        categories = (
            Category.objects.filter(name__icontains=query, products__in=visible)
            .distinct()
            .order_by(starting_first(query), "name")
        )
        return Response(
            {
                "categories": CategorySerializer(categories[:3], many=True).data,
                "products": SuggestionSerializer(
                    products.order_by(starting_first(query), "name", "pk")[:6], many=True
                ).data,
            }
        )


class ProductDetailView(APIView):
    def get(self, request, slug):
        product = get_object_or_404(visible_products(request), slug=slug)
        siblings = with_siblings(product)
        reviews = Review.objects.filter(product__in=siblings, is_hidden=False)
        summary = reviews.aggregate(average=Avg("rating"), count=Count("id"))
        counts = dict(reviews.order_by().values_list("rating").annotate(Count("id")))
        return Response(
            {
                **ProductDetailSerializer(product).data,
                "options": list(
                    siblings.order_by("pk").values("option", "slug", "stock", "price")
                    if product.group
                    else []
                ),
                "rating": {
                    "average": round(summary["average"] or 0, 1),
                    "count": summary["count"],
                    "breakdown": {str(star): counts.get(star, 0) for star in range(5, 0, -1)},
                },
            }
        )


class StockAlertView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "lookup"

    def post(self, request, slug):
        product = get_object_or_404(visible_products(request), slug=slug)
        if product.stock:
            raise ValidationError({"detail": _("This product is in stock.")})
        serializer = StockAlertSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].lower()
        StockAlert.objects.update_or_create(
            product=product, email=email, defaults={"language": language()}
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Reviews --------------------------------------------------------------


class ReviewListView(APIView):
    def get_permissions(self):
        return [] if self.request.method == "GET" else [IsAuthenticated()]

    def get(self, request, slug):
        product = get_object_or_404(visible_products(request), slug=slug)
        bought = OrderItem.objects.filter(
            product__in=with_siblings(product), order__user=OuterRef("user"), order__paid_at__isnull=False
        )
        reviews = (
            Review.objects.filter(product__in=with_siblings(product), is_hidden=False)
            .select_related("user")
            .annotate(is_verified=Exists(bought))[:100]
        )
        return Response(ReviewSerializer(reviews, many=True, context={"request": request}).data)

    def post(self, request, slug):
        product = get_object_or_404(visible_products(request), slug=slug)
        serializer = ReviewSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        already = _("You have already reviewed this product.")
        if Review.objects.filter(product__in=with_siblings(product), user=request.user).exists():
            raise ValidationError({"detail": already})
        try:
            with transaction.atomic():
                serializer.save(product=product, user=request.user)
        except IntegrityError:
            raise ValidationError({"detail": already})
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
    lines = [(item.product.price * item.quantity, shop.vat_rate(item.product)) for item in items]
    subtotal = sum(amount for amount, _rate in lines)
    country = request.query_params.get("country") or shop.country
    pickup = request.query_params.get("pickup") == "true"
    discount = cart.discount if cart else None
    problem = discount.problem(subtotal) if discount and items else ""
    totals = calculate(shop, lines, None if problem else discount, country, pickup)
    to_free_shipping = None
    ships_home = country == shop.country and not pickup
    if shop.free_shipping_over is not None and shop.shipping_fee and ships_home:
        to_free_shipping = max(shop.free_shipping_over - totals.subtotal + totals.discount, 0)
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
            "discount_code": discount.code if discount else None,
            "discount_problem": problem,
            "subtotal": str(totals.subtotal),
            "discount": str(totals.discount),
            "shipping": str(totals.shipping),
            "tax": str(totals.tax),
            "tax_included": totals.tax_included,
            "tax_lines": totals.tax_lines,
            "total": str(totals.total),
            "to_free_shipping": None if to_free_shipping is None else str(to_free_shipping),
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


class CartDiscountView(APIView):
    throttle_classes = [ScopedRateThrottle]  # Codes shouldn't be guessable.
    throttle_scope = "lookup"

    def post(self, request):
        cart = find_cart(request)
        code = str(request.data.get("code", "")).strip().upper()[:30]
        discount = get_current_shop(request).discounts.filter(code=code).first()
        if not cart or not cart.items.exists():
            raise ValidationError({"detail": _("Your cart is empty.")})
        if not discount or not discount.is_active:
            raise ValidationError({"detail": _("We don't recognise this code.")})
        subtotal = sum(i.product.price * i.quantity for i in cart.items.select_related("product"))
        if problem := discount.problem(subtotal):
            raise ValidationError({"detail": problem})
        cart.discount = discount
        cart.save(update_fields=["discount"])
        return cart_response(request, cart)

    def delete(self, request):
        cart = find_cart(request)
        if cart:
            cart.discount = None
            cart.save(update_fields=["discount"])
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

GUEST_ORDERS = "orders"


def my_orders(request):
    """Orders placed by this account, or as a guest in this browser."""
    mine = Q(number__in=request.session.get(GUEST_ORDERS, []))
    if request.user.is_authenticated:
        mine |= Q(user=request.user)
    return Order.objects.filter(mine, shop=find_shop(request))


def remember_order(request, order):
    numbers = request.session.get(GUEST_ORDERS, [])
    request.session[GUEST_ORDERS] = [*numbers[-19:], order.number]


class CheckoutView(APIView):
    throttle_classes = [ScopedRateThrottle]  # Every try sets stock aside.
    throttle_scope = "checkout"

    def post(self, request):
        shop = get_current_shop(request)
        user = request.user if request.user.is_authenticated else None
        data = {"email": user.email if user else "", **request.data}
        serializer = CheckoutSerializer(data=data, context={"shop": shop})
        serializer.is_valid(raise_exception=True)
        details = serializer.validated_data
        expected_total = details.pop("expected_total", None)
        order, url = checkout.start_checkout(
            find_cart(request),
            user,
            details,
            request.data.get("payment_method", Order.Payment.CARD),
            my_orders(request),
            expected_total,
        )
        if user is None:
            remember_order(request, order)
        return Response({"number": order.number, "url": url}, status=status.HTTP_201_CREATED)


class OrderListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        orders = (
            my_orders(request)
            .exclude(status=Order.Status.CANCELLED, paid_at=None, payment_method="card")
            .prefetch_related("items__product")[:100]
        )
        return Response(OrderSerializer(orders, many=True).data)


class OrderDetailView(APIView):
    def get(self, request, number):
        return Response(OrderSerializer(get_object_or_404(my_orders(request), number=number)).data)


class OrderLookupView(APIView):
    """Opens an order for a guest who has its emailed key, or knows its email."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "lookup"

    def post(self, request, number):
        serializer = OrderLookupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        given = serializer.validated_data
        order = Order.objects.filter(shop=find_shop(request), number=number.upper()).first()
        if not order or not (
            secrets.compare_digest(given.get("key", "").encode(), order.access_key.encode())
            # Orders entered by hand may have no email, which nobody can "know".
            or (order.email and given.get("email", "").lower() == order.email.lower())
        ):
            raise NotFound(_("We couldn't find an order with that number and email."))
        remember_order(request, order)
        return Response(OrderSerializer(order).data)


class OrderRefreshView(APIView):
    """Called when the shopper returns from Stripe, in case the webhook is late."""

    def post(self, request, number):
        order = get_object_or_404(my_orders(request), number=number)
        checkout.refresh_payment(order)
        order.refresh_from_db()
        return Response(OrderSerializer(order).data)


class ReorderView(APIView):
    """Puts a past order's items back in the cart, as far as stock allows."""

    def post(self, request, number):
        get_current_shop(request)  # Buying again is buying.
        order = get_object_or_404(my_orders(request), number=number)
        cart = get_or_create_cart(request)
        skipped = []
        for item in order.items.select_related("product"):
            in_cart = item.product and cart.items.filter(product=item.product).first()
            room = item.product.stock - (in_cart.quantity if in_cart else 0) if item.product else 0
            quantity = min(item.quantity, room)
            if quantity <= 0 or not item.product.is_active:
                skipped.append(item.name)
                continue
            add_to_cart(cart, item.product, quantity)
        return Response({"cart": cart_response(request, cart).data, "skipped": skipped})


class DemoPaymentView(APIView):
    """Stands in for Stripe during local development. Never on in production."""

    def post(self, request, number):
        if not settings.DEMO_PAYMENTS:
            raise NotFound
        get_current_shop(request)  # A closed shop takes no money.
        order = get_object_or_404(my_orders(request), number=number, status=Order.Status.PENDING)
        checkout.mark_paid(order)
        order.refresh_from_db()
        return Response(OrderSerializer(order).data)


@csrf_exempt  # Stripe signs each request instead.
@require_POST
def stripe_webhook(request):
    """Events from the platform's account and from every shop's connected account."""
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

    account = getattr(event, "account", None) or ""
    thing = event.data.object
    if event.type in {"checkout.session.completed", "checkout.session.expired"}:
        # The account must match: a shop controls what its own Stripe account sends.
        order = Order.objects.filter(stripe_session_id=thing.id, stripe_account_id=account).first()
        if order and event.type == "checkout.session.expired":
            checkout.cancel_unpaid(order)
        elif order and thing.payment_status == "paid":
            checkout.mark_paid(order, thing.payment_intent)
    elif event.type == "charge.refunded" and thing.payment_intent:
        # Refunded here or in Stripe's dashboard, in full or in part.
        order = Order.objects.filter(
            stripe_payment_id=thing.payment_intent, stripe_account_id=account
        ).first()
        if order:
            refunds.stripe_refunded(order, refunds.amount_refunded(thing, order))
    elif event.type == "account.application.deauthorized" and account:
        billing.disconnect(account)
    elif event.type.startswith("customer.subscription.") and not account:
        billing.sync_subscription(thing)
    elif event.type == "account.updated":
        billing.sync_account(thing)
    return HttpResponse(status=200)
