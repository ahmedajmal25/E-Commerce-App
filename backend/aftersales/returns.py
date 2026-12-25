"""Returns and withdrawals, from the customer's request to the refund.

Every change holds the lock on the order, so double clicks and crossing requests
can't return an item twice or put it back in stock twice.
"""

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError

from store import checkout
from store.emails import quietly
from store.formats import language
from business.models import OrderEvent, StockChange
from business.stock import return_stock
from business.timeline import record
from store.models import Order

from . import emails, refunds
from .amounts import paid_for, value_of
from .dates import can_withdraw
from .models import ReturnItem, ReturnRequest

Status = ReturnRequest.Status
OPEN = [Status.REQUESTED, Status.ACCEPTED]
SENT = [Order.Status.SHIPPED, Order.Status.DELIVERED]
NOT_SENT = [Order.Status.PAID, Order.Status.CONFIRMED]


def quantities(order, **which):
    """{order item id: how many are in return requests matching `which`}"""
    rows = (
        ReturnItem.objects.filter(return_request__order=order, **which)
        .values_list("order_item_id")
        .annotate(sum=Sum("quantity"))
        .order_by()
    )
    return dict(rows)


def returnable(order):
    """{order item id: how many can still be asked for}. Declined requests don't count."""
    if order.status not in SENT + NOT_SENT or order.refunded_at:
        return {}
    taken = quantities(order, return_request__status__in=[s for s in Status if s != Status.DECLINED])
    return {item.pk: item.quantity - taken.get(item.pk, 0) for item in order.items.all()}


def may_request(order):
    """Before an order is sent, only withdrawing makes sense."""
    return bool(any(returnable(order).values())) and (
        order.status in SENT or can_withdraw(order, timezone.now())
    )


@transaction.atomic
def create(order, wanted, name, email, reason="", comment=""):
    """`wanted` is {order item id: quantity}."""
    order = refunds.lock(order)
    left = returnable(order)
    if not may_request(order):
        raise ValidationError({"detail": _("This order can't be returned any more.")})
    if not wanted or any(not 0 < n <= left.get(pk, 0) for pk, n in wanted.items()):
        raise ValidationError({"items": _("Choose how many of each item you want to return.")})
    request = ReturnRequest.objects.create(
        order=order,
        is_withdrawal=can_withdraw(order, timezone.now()),
        name=name,
        email=email,
        reason=reason,
        comment=comment,
        language=language(),
    )
    ReturnItem.objects.bulk_create(
        ReturnItem(return_request=request, order_item_id=pk, quantity=n) for pk, n in wanted.items()
    )
    transaction.on_commit(lambda: quietly(emails.send_return_received, request))
    transaction.on_commit(lambda: quietly(emails.send_new_return, request))
    return request


def locked(request):
    order = refunds.lock(request.order)
    return order, ReturnRequest.objects.get(pk=request.pk)


@transaction.atomic
def answer(request, accept, message="", exemption=""):
    _order, request = locked(request)
    if request.status != Status.REQUESTED:
        raise ValidationError({"detail": _("This request has already been answered.")})
    if not accept and request.is_withdrawal and not exemption:
        raise ValidationError(
            {"exemption": _("A withdrawal can only be declined if the goods are exempt by law.")}
        )
    request.status = Status.ACCEPTED if accept else Status.DECLINED
    request.message, request.exemption = message, "" if accept else exemption
    request.save(update_fields=["status", "message", "exemption"])
    transaction.on_commit(lambda: quietly(emails.send_return_answered, request))


@transaction.atomic
def receive(request, restock=None, by=None):
    """`restock` is {return item id: how many go back in stock}; all of them if left out."""
    _order, request = locked(request)
    if request.received_at or request.status == Status.DECLINED:
        raise ValidationError({"detail": _("These items can't be marked as received.")})
    items = list(request.items.select_related("order_item").order_by("order_item__product_id"))
    back = []
    for item in items:
        item.restocked = item.quantity if restock is None else restock.get(item.pk, 0)
        if not 0 <= item.restocked <= item.quantity:
            raise ValidationError({"restock": _("You can't restock more than was returned.")})
        item.save(update_fields=["restocked"])
        back.append(
            type(item.order_item)(product_id=item.order_item.product_id, quantity=item.restocked)
        )
    return_stock(back, StockChange.Reason.RETURN, request.order, by)
    record(request.order, OrderEvent.Kind.RETURNED, by, items=sum(item.quantity for item in items))
    request.received_at = timezone.now()
    if request.status != Status.REFUNDED:
        request.status = Status.RECEIVED
    request.save(update_fields=["status", "received_at"])


def refund_for(request):
    """({VAT rate: amount}, suggested total) for a request. Delivery is included when
    a withdrawal takes back everything that was left."""
    order = request.order
    mine = {item.order_item_id: item.quantity for item in request.items.all()}
    earlier = quantities(order, return_request__pk__lt=request.pk, return_request__status__in=[
        s for s in Status if s != Status.DECLINED])  # fmt: skip
    wanted = value_of(order, mine, earlier)
    all_back = all(
        earlier.get(item.pk, 0) + mine.get(item.pk, 0) >= item.quantity for item in order.items.all()
    )
    if request.is_withdrawal and all_back:
        for rate, amount in paid_for(order)[1].items():
            wanted[rate] = wanted.get(rate, 0) + amount
    left = order.total - refunds.refunded(order)
    return wanted, max(min(sum(wanted.values()), left), 0)


def refund(request, amount, already_refunded, paid_back=False, by=None):
    message = _("Stripe couldn't make this refund, so nothing was changed.")
    with refunds.stripe_problems(request.order, message), transaction.atomic():
        order, request = locked(request)
        if request.status in [Status.DECLINED, Status.REFUNDED]:
            raise ValidationError({"detail": _("This request is already closed.")})
        wanted, _suggested = refund_for(request)
        refunds.give_back_locked(
            order, amount, already_refunded, paid_back, return_request=request, wanted=wanted, by=by
        )
        request.status = Status.REFUNDED
        request.save(update_fields=["status"])


def check_can_ship(order):
    if order.returns.filter(is_withdrawal=True, status__in=OPEN).exists():
        raise ValidationError(
            {"detail": _("The customer has withdrawn. Handle the return or cancel the order first.")}
        )


def already_restocked(order):
    rows = (
        ReturnItem.objects.filter(return_request__order=order)
        .values_list("order_item_id")
        .annotate(sum=Sum("restocked"))
        .order_by()
    )
    return dict(rows)


def close_all(order):
    """The order was cancelled, which pays everything back and restocks the rest."""
    order.returns.filter(status__in=OPEN + [Status.RECEIVED]).update(
        status=Status.REFUNDED if order.paid_at else Status.RECEIVED
    )
