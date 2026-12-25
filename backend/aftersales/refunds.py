"""Every way money goes back to a customer. All of them end in `record`.

Whoever changes an order's refunds holds the lock on the order, so clicks and
webhooks can come in any order without paying back too much.
"""

from contextlib import contextmanager
from decimal import Decimal

import stripe
from django.db import transaction
from django.db.models import F, Sum
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError

from business.models import OrderEvent
from business.timeline import record as note_event
from store import checkout
from store.emails import quietly
from store.formats import money_text
from store.models import Order
from store.pricing import money

from . import documents, emails
from .amounts import divide_refund
from .models import Refund, RefundTally

Method = Refund.Method


def refunded(order, **which):
    return money(order.refunds.filter(**which).aggregate(sum=Sum("amount"))["sum"] or 0)


def lock(order):
    return Order.objects.select_for_update().get(pk=order.pk)


def method_for(order):
    """How this order can be refunded, or None if there's nothing to give back."""
    if order.payment_method == Order.Payment.CARD:
        return Method.CARD if order.paid_at else None
    if order.paid_at:
        return Method.BY_HAND
    # Refused at the door, or returned before it was paid: only the invoice is corrected.
    return Method.NOT_PAID if order.status == Order.Status.SHIPPED else None


def record(order, amount, method, reason="", return_request=None, wanted=None, by=None):
    """Write down a refund that was made. The caller has locked the order."""
    before = [line for refund in order.refunds.all() for line in refund.tax_lines]
    refund = Refund.objects.create(
        order=order,
        amount=amount,
        method=method,
        reason=reason,
        return_request=return_request,
        tax_lines=divide_refund(order, before, amount, wanted),
    )
    if refunded(order) == order.total:
        order.refunded_at = timezone.now()
        order.save(update_fields=["refunded_at"])
    documents.credit_note(refund)
    note_event(order, OrderEvent.Kind.REFUNDED, by, amount=str(amount))
    return refund


def pay_back(order, amount, method):
    """Move the money, if we're the ones to do it. Demo payments have none."""
    if method != Method.CARD or not order.stripe_payment_id:
        return
    before = refunded(order)
    tally = RefundTally.objects.filter(order=order).first()
    key = f"refund-{order.number}-{before}-{amount}-{tally.refused if tally else 0}"
    checkout.refund_card(order, amount, not before and amount == order.total, key)


@contextmanager
def stripe_problems(order, message):
    """Goes around the transaction, because that is undone when Stripe refuses."""
    try:
        yield
    except stripe.StripeError as error:
        # Without an answer we can't know, so the next try must use the same key.
        if isinstance(error, (stripe.InvalidRequestError, stripe.CardError)):
            RefundTally.objects.get_or_create(order=order)
            RefundTally.objects.filter(order=order).update(refused=F("refused") + 1)
        raise checkout.PaymentUnavailable(message) from error


def give_back(order, amount, already_refunded, paid_back=False, **details):
    """Refund part or all of an order. `already_refunded` is what the owner saw, so a
    second click or an old page can't refund twice."""
    message = _("Stripe couldn't make this refund, so nothing was changed.")
    with stripe_problems(order, message), transaction.atomic():
        return give_back_locked(lock(order), amount, already_refunded, paid_back, **details)


def give_back_locked(order, amount, already_refunded, paid_back, **details):
    method = method_for(order)
    if method is None:
        raise ValidationError({"detail": _("This order hasn't been paid.")})
    before = refunded(order)
    if already_refunded != before:
        raise ValidationError(
            {
                "detail": _("%(amount)s of this order was already refunded. Please check again.")
                % {"amount": money_text(before, order.currency)}
            }
        )
    if amount > order.total - before:
        raise ValidationError(
            {
                "amount": _("You can refund %(amount)s at most.")
                % {"amount": money_text(order.total - before, order.currency)}
            }
        )
    if method == Method.BY_HAND and not paid_back:
        raise ValidationError(
            {"paid_back": _("Pay the customer back first, then confirm it here.")}
        )
    pay_back(order, amount, method)
    refund = record(order, amount, method, **details)
    transaction.on_commit(lambda: quietly(emails.send_refunded, refund))
    return refund


def refund_the_rest(order, by=None):
    """For an order that is being cancelled. The caller has locked it."""
    rest = order.total - refunded(order)
    if order.paid_at and rest > 0:
        method = method_for(order)
        pay_back(order, rest, method)
        record(order, rest, method, by=by)


def amount_refunded(charge, order):
    """How much of a Stripe charge has been paid back in total."""
    cents = getattr(charge, "amount_refunded", None)
    if cents is None:
        return order.total if charge.refunded else money(0)
    return money(Decimal(cents) / 100)


@transaction.atomic
def stripe_refunded(order, total):
    """Stripe says this much was refunded. Whatever we didn't do was done in Stripe's
    own dashboard. These messages can be late, repeated or out of order."""
    order = lock(order)
    tally, _created = RefundTally.objects.get_or_create(order=order)
    tally.seen_at_stripe = max(tally.seen_at_stripe, total)
    tally.save(update_fields=["seen_at_stripe"])
    unknown = tally.seen_at_stripe - refunded(order, method=Method.CARD)
    unknown = min(unknown, order.total - refunded(order))
    if unknown > 0:
        refund = record(order, unknown, Method.CARD)
        transaction.on_commit(lambda: quietly(emails.send_refunded, refund))
