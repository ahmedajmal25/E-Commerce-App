"""Orders that staff enter by hand, for someone in the shop or on the phone.

They go through the online shop's own `create_order`, by way of a cart that only
exists for a moment, so stock, discounts, shipping and tax can never differ.
"""

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError

from aftersales import documents
from store.checkout import create_order
from store.emails import quietly, send_order_confirmation
from store.models import Cart, CartItem, Order

from .models import OfflineSale, OrderEvent
from .once import once
from .timeline import record

Status, Payment, Kind = Order.Status, Order.Payment, OrderEvent.Kind
RECEIVED = [Payment.CASH, Payment.TERMINAL, Payment.TRANSFER]


def create(shop, by, data):
    """`data` comes from OfflineOrderSerializer."""
    if not shop.plan_is_current:
        raise ValidationError({"detail": _("Subscribe to keep taking orders.")})
    discount = None
    if code := data.get("discount_code", "").strip().upper():
        discount = shop.discounts.filter(code=code).first()
        if discount is None:
            raise ValidationError({"discount_code": _("You don't have a code like this.")})
    cart = Cart.objects.create(shop=shop, discount=discount)
    CartItem.objects.bulk_create(CartItem(cart=cart, **item) for item in data["items"])
    method = data["payment_method"]
    order = create_order(cart, None, data["details"], method, data.get("expected_total"), by)
    cart.delete()

    order.cart = None
    order.language = shop.language
    is_paid = method != Payment.LATER
    if is_paid:
        order.paid_at = timezone.now()
    if data["handed_over"]:
        order.status, order.delivered_at = Status.DELIVERED, timezone.now()
    else:
        order.status = Status.PAID if is_paid else Status.CONFIRMED
    order.save()
    OfflineSale.objects.create(order=order, place=data["place"], phone=data.get("phone", ""))
    if is_paid:
        record(order, Kind.PAID, by, method=method)
    if data["handed_over"]:
        record(order, Kind.DELIVERED, by)
    return order


@transaction.atomic
def enter_order(shop, by, data):
    """(order, is_new)"""
    submission, is_first = once(shop, "order", data["request_id"])
    if not is_first:
        return shop.orders.get(number=submission.result), False
    order = create(shop, by, data)
    if data["handed_over"]:  # Nothing will be shipped later, which is when it's made otherwise.
        documents.invoice(order)
    submission.result = order.number
    submission.save(update_fields=["result"])
    if order.email and not data["handed_over"]:
        transaction.on_commit(lambda: quietly(send_order_confirmation, order))
    return order, True


@transaction.atomic
def preview_order(shop, by, data):
    """What it would come to: really made, by the same code, and then undone."""
    order = create(shop, by, data)
    transaction.set_rollback(True)
    return order


@transaction.atomic
def receive_payment(order, method, by):
    """For orders to be paid later. A second click changes nothing."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.paid_at:
        return
    if order.payment_method != Payment.LATER or order.status == Status.CANCELLED:
        raise ValidationError({"detail": _("This order isn't waiting for a later payment.")})
    order.payment_method, order.paid_at = method, timezone.now()
    if order.status == Status.CONFIRMED:
        order.status = Status.PAID
    order.save(update_fields=["payment_method", "paid_at", "status"])
    record(order, Kind.PAID, by, method=method)
