"""Turning a cart into an order, and an order into a paid one.

Stock is set aside when the order is created, so two shoppers can't pay for the
same last item. It goes back if the payment is abandoned.
"""

import logging
from dataclasses import asdict
from datetime import timedelta
from decimal import Decimal

import stripe
from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from django.utils.translation import gettext as _, gettext_lazy
from rest_framework.exceptions import APIException, ValidationError

from aftersales import documents, refunds, returns
from business.models import OrderEvent, StockChange
from business.stock import return_stock, take_stock
from business.timeline import record

from . import emails
from .cart import check_stock
from .formats import language, money_text
from .models import Cart, CartItem, DiscountCode, Order, OrderItem, Product
from .pricing import calculate

logger = logging.getLogger(__name__)

# Stripe's minimum is 30 minutes; the extra minutes allow for clock differences.
PAYMENT_WINDOW = timedelta(minutes=35)
STRIPE_MINIMUM = Decimal("0.50")
LARGEST_ORDER = Decimal("999999.99")  # Also Stripe's limit.

Status, Payment = Order.Status, Order.Payment


class PaymentUnavailable(APIException):
    status_code = 502
    default_detail = gettext_lazy("We couldn't reach the payment provider. Please try again.")


def stripe_client():
    return stripe.StripeClient(settings.STRIPE_SECRET_KEY)


def for_account(account_id, **options):
    """Payments happen in the shop's own Stripe account, if it has one."""
    return {**options, **({"stripe_account": account_id} if account_id else {})}


def start_checkout(cart, user, details, method, previous_orders, expected_total=None):
    """Create the order and return (order, address to send the shopper to).

    `expected_total` is what the shopper saw. If a price has changed since, they
    get to look again instead of paying something they didn't agree to.
    """
    if cart is None:
        raise ValidationError({"detail": _("Your cart is empty.")})
    shop = cart.shop
    if not shop.payment_methods:
        raise ValidationError({"detail": _("This shop isn't taking orders right now.")})
    if method not in shop.payment_methods:
        raise ValidationError({"detail": _("This way of paying isn't available.")})

    for old in previous_orders.filter(shop=shop, status=Status.PENDING):
        refresh_payment(old, abandon=True)

    order = create_order(cart, user, details, method, expected_total)
    order_page = f"{shop.url}/orders/{order.number}"
    if method == Payment.DELIVERY:
        return order, order_page
    if order.total == 0:  # A discount covered everything.
        mark_paid(order)
        return order, order_page
    if settings.DEMO_PAYMENTS:
        return order, f"{shop.url}/checkout/demo/{order.number}"

    try:
        session = create_stripe_session(order)
    except stripe.StripeError as error:
        logger.exception("Could not start payment for %s", order.number)
        cancel_unpaid(order)
        raise PaymentUnavailable from error

    saved = Order.objects.filter(pk=order.pk, status=Status.PENDING).update(
        stripe_session_id=session.id
    )
    if not saved:
        # A second checkout replaced this one while we were talking to Stripe.
        stripe_client().v1.checkout.sessions.expire(
            session.id, options=for_account(order.stripe_account_id)
        )
        raise ValidationError({"detail": _("This checkout was replaced by a newer one.")})
    return order, session.url


@transaction.atomic
def create_order(cart, user, details, method, expected_total=None, by=None):
    """`by` is the member of staff, if one enters the order for a customer."""
    cart = Cart.objects.select_for_update().get(pk=cart.pk)
    shop = cart.shop
    items = list(cart.items.all())
    if not items:
        raise ValidationError({"detail": _("Your cart is empty.")})

    # Always lock in the same order, so two checkouts can't block each other.
    locked = Product.objects.select_for_update(of=["self"]).select_related("category")
    locked = locked.filter(pk__in=[item.product_id for item in items]).order_by("pk")
    products = {product.pk: product for product in locked}

    lines = []
    for item in items:
        product = products[item.product_id]
        check_stock(product, item.quantity)
        lines.append(
            OrderItem(
                product=product, name=str(product), price=product.price, quantity=item.quantity,
                tax_rate=shop.vat_rate(product),
            )
        )
    subtotal = sum(line.subtotal for line in lines)

    discount = None
    if cart.discount_id:
        discount = DiscountCode.objects.select_for_update().get(pk=cart.discount_id)
        if problem := discount.problem(subtotal):
            raise ValidationError({"detail": f"{discount.code}: {problem}"})
        discount.used += 1
        discount.save(update_fields=["used"])

    amounts = [(line.subtotal, line.tax_rate) for line in lines]
    totals = calculate(shop, amounts, discount, details.get("country"), details.get("pickup"))
    if expected_total is not None and totals.total != expected_total:
        raise ValidationError(
            {
                "detail": _("The total is now %(total)s. Please check your order and try again.")
                % {"total": money_text(totals.total, shop.currency)}
            }
        )
    if totals.total > LARGEST_ORDER:
        raise ValidationError({"detail": _("This order is too large to place online.")})
    if method == Payment.CARD and 0 < totals.total < STRIPE_MINIMUM:
        raise ValidationError(
            {
                "detail": _("Card payments start at %(amount)s.")
                % {"amount": money_text(STRIPE_MINIMUM, shop.currency)}
            }
        )

    order = Order.objects.create(
        shop=shop,
        user=user,
        cart=cart,
        currency=shop.currency,
        language=language(),
        small_business=shop.small_business,
        payment_method=method,
        status=Status.CONFIRMED if method == Payment.DELIVERY else Status.PENDING,
        discount_code=discount,
        stripe_account_id=shop.stripe_account_id if shop.stripe_ready else "",
        **asdict(totals),
        **details,
    )
    for line in lines:
        line.order = order
    OrderItem.objects.bulk_create(lines)
    take_stock(order, by)
    record(order, OrderEvent.Kind.PLACED, by)
    if method == Payment.DELIVERY:
        order_placed(order)
    return order


def create_stripe_session(order):
    client = stripe_client()
    options = for_account(order.stripe_account_id)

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
    if order.shipping:
        lines.append(line(_("Shipping"), order.shipping))
    if order.tax and not order.tax_included:
        lines.append(line(_("Tax"), order.tax))

    params = {
        "mode": "payment",
        "locale": order.language,
        # Cards settle at once, so "completed" always means "paid".
        "payment_method_types": ["card"],
        "line_items": lines,
        "client_reference_id": order.number,
        "customer_email": order.email,
        "success_url": f"{order.shop.url}/orders/{order.number}",
        "cancel_url": f"{order.shop.url}/cart",
        "expires_at": int((timezone.now() + PAYMENT_WINDOW).timestamp()),
    }
    if order.discount:
        coupon = client.v1.coupons.create(
            params={
                "amount_off": int(order.discount * 100),
                "currency": order.currency.lower(),
                "duration": "once",
                "max_redemptions": 1,
                "name": order.discount_code.code,
            },
            options={**options, "idempotency_key": f"discount-{order.number}"},
        )
        params["discounts"] = [{"coupon": coupon.id}]
    return client.v1.checkout.sessions.create(
        params=params, options={**options, "idempotency_key": f"checkout-{order.number}"}
    )


def refresh_payment(order, abandon=False):
    """Ask Stripe what happened to a pending order, and update it to match.

    With abandon=True, an unfinished payment is closed and its stock released.
    """
    if order.status != Status.PENDING:
        return
    if not order.stripe_session_id:
        if abandon:
            cancel_unpaid(order)
        return
    sessions = stripe_client().v1.checkout.sessions
    options = for_account(order.stripe_account_id)
    try:
        session = sessions.retrieve(order.stripe_session_id, options=options)
        if session.payment_status == "paid":
            mark_paid(order, session.payment_intent)
            return
        if session.status == "open" and abandon:
            session = sessions.expire(order.stripe_session_id, options=options)
    except stripe.PermissionError:
        # The shop disconnected its Stripe account, so we can never find out.
        logger.warning("%s: no access to its Stripe account any more", order.number)
        if abandon:
            cancel_unpaid(order)
        return
    except stripe.StripeError as error:
        raise PaymentUnavailable from error
    if session.status == "expired":
        cancel_unpaid(order)


def order_placed(order):
    """Empty the cart of what was bought, and tell the customer and the shop."""
    for item in order.items.all():
        in_cart = CartItem.objects.filter(cart=order.cart_id, product=item.product_id).first()
        if not order.cart_id or not in_cart:
            continue
        if in_cart.quantity > item.quantity:  # More was added after checkout began.
            in_cart.quantity -= item.quantity
            in_cart.save(update_fields=["quantity"])
        else:
            in_cart.delete()
    Cart.objects.filter(pk=order.cart_id).update(discount=None)
    transaction.on_commit(lambda: emails.quietly(emails.send_order_confirmation, order))
    transaction.on_commit(lambda: emails.quietly(emails.send_new_order, order))


@transaction.atomic
def mark_paid(order, payment_id=""):
    """Safe to call twice: the webhook and the shopper's return both do."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.paid_at:
        return
    if order.status == Status.CANCELLED:
        # Paid at the very last moment, after the stock went back. Take it again.
        logger.warning("Order %s was paid after being cancelled; check its stock.", order.number)
        take_stock(order)
    order.status = Status.PAID
    order.paid_at = timezone.now()
    order.stripe_payment_id = payment_id or ""
    order.save(update_fields=["status", "paid_at", "stripe_payment_id"])
    record(order, OrderEvent.Kind.PAID)
    order_placed(order)


def undo_reservation(order, already_back=None, by=None):
    """`already_back` holds how many of each order item are in stock again."""
    items = list(order.items.all())
    for item in items:
        item.quantity -= (already_back or {}).get(item.pk, 0)
    return_stock(items, StockChange.Reason.CANCELLED, order, by)
    if order.discount_code_id:
        DiscountCode.objects.filter(pk=order.discount_code_id, used__gt=0).update(
            used=F("used") - 1
        )


@transaction.atomic
def cancel_unpaid(order):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status == Status.PENDING:
        order.status = Status.CANCELLED
        order.save(update_fields=["status"])
        undo_reservation(order)
        record(order, OrderEvent.Kind.EXPIRED)


# --- What the shop does with an order ---------------------------------------


@transaction.atomic
def ship(order, carrier="", tracking_number="", tracking_url="", by=None):
    """Send it, or for a pickup order: have it ready to collect."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status not in {Status.PAID, Status.CONFIRMED}:
        raise ValidationError({"detail": _("Only paid or confirmed orders can be shipped.")})
    if order.refunded_at:
        raise ValidationError({"detail": _("This order was refunded. Cancel it instead.")})
    returns.check_can_ship(order)
    order.status, order.shipped_at = Status.SHIPPED, timezone.now()
    order.carrier = carrier
    order.tracking_number, order.tracking_url = tracking_number, tracking_url
    order.save(update_fields=["status", "shipped_at", "carrier", "tracking_number", "tracking_url"])
    documents.invoice(order)
    record(order, OrderEvent.Kind.SHIPPED, by, carrier=carrier, tracking_number=tracking_number)
    transaction.on_commit(lambda: emails.quietly(emails.send_shipped, order))


@transaction.atomic
def deliver(order, by=None):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status != Status.SHIPPED:
        raise ValidationError({"detail": _("Mark the order as shipped first.")})
    order.status, order.delivered_at = Status.DELIVERED, timezone.now()
    if order.payment_method == Payment.DELIVERY:
        order.paid_at = timezone.now()  # The customer paid at the door.
    order.save(update_fields=["status", "paid_at", "delivered_at"])
    record(order, OrderEvent.Kind.DELIVERED, by)


def refund_card(order, amount, is_everything, key):
    """Give money back through Stripe. The same key never refunds twice."""
    params = {"payment_intent": order.stripe_payment_id}
    if not is_everything:
        params["amount"] = int(amount * 100)
    try:
        stripe_client().v1.refunds.create(
            params=params, options=for_account(order.stripe_account_id, idempotency_key=key)
        )
    except stripe.StripeError as error:
        if error.code != "charge_already_refunded" or not is_everything:
            logger.exception("Could not refund %s", order.number)
            raise


def cancel(order, by=None):
    """Cancel an order that hasn't shipped: refund the card and return the stock."""
    message = _("Stripe couldn't refund this order, so it wasn't cancelled.")
    with refunds.stripe_problems(order, message):
        cancel_locked(order, by)


@transaction.atomic
def cancel_locked(order, by=None):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status not in {Status.PAID, Status.CONFIRMED}:
        raise ValidationError({"detail": _("Only orders that haven't shipped can be cancelled.")})
    refunds.refund_the_rest(order, by)
    order.status = Status.CANCELLED
    order.save(update_fields=["status", "refunded_at"])
    undo_reservation(order, returns.already_restocked(order), by)
    returns.close_all(order)
    record(order, OrderEvent.Kind.CANCELLED, by, refunded=bool(order.refunded_at))
    transaction.on_commit(lambda: emails.quietly(emails.send_cancelled, order))
