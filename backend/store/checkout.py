"""Turning a cart into a paid order.

Stock is set aside when the order is created, so two shoppers can't pay for the
same last item. It goes back if the payment is abandoned.
"""

import logging
from datetime import timedelta
from decimal import Decimal

import stripe
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError

from .cart import check_stock
from .models import Cart, CartItem, Order, OrderItem, Product, return_stock

logger = logging.getLogger(__name__)

# Stripe's minimum is 30 minutes; the extra minutes allow for clock differences.
PAYMENT_WINDOW = timedelta(minutes=35)


class PaymentUnavailable(APIException):
    status_code = 502
    default_detail = "We couldn't reach the payment provider. Please try again."


def stripe_sessions():
    return stripe.StripeClient(settings.STRIPE_SECRET_KEY).v1.checkout.sessions


def start_checkout(user, shop, details):
    """Create the order and return (order, address to send the shopper to)."""
    if not settings.STRIPE_SECRET_KEY and not settings.DEMO_PAYMENTS:
        raise PaymentUnavailable("Payments have not been set up yet.")

    for old in Order.objects.filter(user=user, shop=shop, status=Order.Status.PENDING):
        refresh_payment(old, abandon=True)

    order = create_order(user, shop, details)
    if settings.DEMO_PAYMENTS:
        return order, f"/checkout/demo/{order.number}"

    try:
        session = create_stripe_session(order)
    except stripe.StripeError as error:
        logger.exception("Could not start payment for %s", order.number)
        cancel_unpaid(order)
        raise PaymentUnavailable from error

    saved = Order.objects.filter(pk=order.pk, status=Order.Status.PENDING).update(
        stripe_session_id=session.id
    )
    if not saved:
        # A second checkout replaced this one while we were talking to Stripe.
        stripe_sessions().expire(session.id)
        raise ValidationError({"detail": "This checkout was replaced by a newer one."})
    return order, session.url


@transaction.atomic
def create_order(user, shop, details):
    cart = Cart.objects.select_for_update().filter(user=user, shop=shop).first()
    items = list(cart.items.all()) if cart else []
    if not items:
        raise ValidationError({"detail": "Your cart is empty."})

    # Always lock in the same order, so two checkouts can't block each other.
    locked = Product.objects.select_for_update().filter(pk__in=[i.product_id for i in items])
    products = {product.pk: product for product in locked.order_by("pk")}

    lines, subtotal = [], Decimal(0)
    for item in items:
        product = products[item.product_id]
        check_stock(product, item.quantity)
        product.stock -= item.quantity
        product.save(update_fields=["stock"])
        lines.append(
            OrderItem(
                product=product, name=product.name, price=product.price, quantity=item.quantity
            )
        )
        subtotal += product.price * item.quantity

    order = Order.objects.create(
        shop=shop,
        user=user,
        email=user.email,
        currency=shop.currency,
        **shop.totals(subtotal),
        **details,
    )
    for line in lines:
        line.order = order
    OrderItem.objects.bulk_create(lines)
    return order


def create_stripe_session(order):
    def line(name, amount, quantity=1):
        return {
            "quantity": quantity,
            "price_data": {
                "currency": order.currency.lower(),
                "unit_amount": int(amount * 100),
                "product_data": {"name": name},
            },
        }

    lines = [line(item.name, item.price, item.quantity) for item in order.items.all()]
    if order.tax:
        lines.append(line("Tax", order.tax))
    page = f"{settings.FRONTEND_URL}/orders/{order.number}"
    return stripe_sessions().create(
        params={
            "mode": "payment",
            # Cards settle at once, so "completed" always means "paid".
            "payment_method_types": ["card"],
            "line_items": lines,
            "client_reference_id": order.number,
            "customer_email": order.email,
            "success_url": page,
            "cancel_url": f"{settings.FRONTEND_URL}/cart",
            "expires_at": int((timezone.now() + PAYMENT_WINDOW).timestamp()),
        },
        options={"idempotency_key": f"checkout-{order.number}"},
    )


def refresh_payment(order, abandon=False):
    """Ask Stripe what happened to a pending order, and update it to match.

    With abandon=True, an unfinished payment is closed and its stock released.
    """
    if order.status != Order.Status.PENDING:
        return
    if not order.stripe_session_id:
        if abandon:
            cancel_unpaid(order)
        return
    try:
        session = stripe_sessions().retrieve(order.stripe_session_id)
        if session.payment_status == "paid":
            mark_paid(order)
            return
        if session.status == "open" and abandon:
            session = stripe_sessions().expire(order.stripe_session_id)
    except stripe.StripeError as error:
        raise PaymentUnavailable from error
    if session.status == "expired":
        cancel_unpaid(order)


@transaction.atomic
def mark_paid(order):
    """Safe to call twice: the webhook and the shopper's return both do."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.paid_at:
        return
    items = list(order.items.all())
    if order.status == Order.Status.CANCELLED:
        # Paid at the very last moment, after the stock went back. Take it again.
        logger.warning("Order %s was paid after being cancelled; check its stock.", order.number)
        for item in items:
            product = Product.objects.select_for_update().filter(pk=item.product_id).first()
            if product:
                product.stock = max(0, product.stock - item.quantity)
                product.save(update_fields=["stock"])
    order.status = Order.Status.PAID
    order.paid_at = timezone.now()
    order.save(update_fields=["status", "paid_at"])

    # Remove what was bought, keeping anything added to the cart since.
    for item in items:
        in_cart = CartItem.objects.filter(
            cart__user=order.user_id, cart__shop=order.shop_id, product=item.product_id
        ).first()
        if order.user_id and in_cart:
            if in_cart.quantity > item.quantity:
                in_cart.quantity -= item.quantity
                in_cart.save(update_fields=["quantity"])
            else:
                in_cart.delete()


@transaction.atomic
def cancel_unpaid(order):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status == Order.Status.PENDING:
        order.status = Order.Status.CANCELLED
        order.save(update_fields=["status"])
        return_stock(order.items.all())
