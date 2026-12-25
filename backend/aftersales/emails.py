"""Emails about invoices, returns and refunds."""

from django.conf import settings
from django.utils import timezone
from django.utils.translation import gettext as _

from store.email_layout import Link, Panel
from store.emails import greeting, order_link, send, written_in
from store.formats import money_text

from .dates import SHOP_TIME


def names(order):
    return {"shop": order.shop.name, "number": order.number}


def items_text(request):
    return Panel(
        "\n".join(
            f"{item.quantity} x {item.order_item.name}"
            for item in request.items.select_related("order_item")
        )
    )


def owner_address(shop):
    return shop.contact_email or (shop.owner.email if shop.owner else "")


@written_in(lambda document: document.order.language)
def send_invoice(document):
    from .documents import attachment

    order = document.order
    send(
        order.email,
        _("Your invoice for order %(number)s") % names(order),
        [greeting(order.full_name), _("Your invoice is attached."), order_link(order)],
        order.shop,
        attachments=attachment(document),
    )


@written_in(lambda request: request.language)
def send_return_received(request):
    """The law asks for what was said and when it arrived, by date and time."""
    order = request.order
    received = timezone.localtime(request.created_at, SHOP_TIME).strftime("%Y-%m-%d %H:%M %Z")
    if request.is_withdrawal:
        subject = _("We received your withdrawal for order %(number)s") % names(order)
        said = _("I withdraw from the contract for these items:")
    else:
        subject = _("We received your return request for order %(number)s") % names(order)
        said = _("I would like to return these items:")
    send(
        request.email,
        subject,
        [
            greeting(request.name),
            _("Received on: %(moment)s") % {"moment": received},
            _("Name: %(name)s") % {"name": request.name},
            _("Order: %(number)s") % names(order),
            _("Confirmation sent to: %(email)s") % {"email": request.email},
            said,
            items_text(request),
            request.reason and _("Reason: %(reason)s") % {"reason": request.get_reason_display()},
            request.comment,
            _("We'll be in touch about what happens next."),
            order_link(order),
        ],
        order.shop,
    )


@written_in(lambda request: request.order.shop.language)
def send_new_return(request):
    order = request.order
    to = owner_address(order.shop)
    if not to:
        return
    send(
        to,
        _("Return request for order %(number)s") % names(order),
        [
            _("%(name)s wants to return:") % {"name": request.name},
            items_text(request),
            request.reason and _("Reason: %(reason)s") % {"reason": request.get_reason_display()},
            request.comment,
            request.is_withdrawal and _("This is a legal withdrawal. You can't refuse it."),
            Link(
                _("Open order"),
                f"{settings.FRONTEND_URL}/dashboard/orders/{order.number}",
                _("Open it: %(link)s"),
            ),
        ],
    )


@written_in(lambda request: request.language)
def send_return_answered(request):
    order = request.order
    accepted = request.status == request.Status.ACCEPTED
    subject = (
        _("Your return for order %(number)s was accepted")
        if accepted
        else _("Your return for order %(number)s was declined")
    ) % names(order)
    send(
        request.email,
        subject,
        [
            greeting(request.name),
            request.exemption
            and _("These goods have no right of withdrawal: %(reason)s")
            % {"reason": request.get_exemption_display()},
            request.message,
            order_link(order),
        ],
        order.shop,
    )


@written_in(lambda refund: refund.order.language)
def send_refunded(refund):
    from .documents import attachment

    order = refund.order
    amount = {"amount": money_text(refund.amount, order.currency), **names(order)}
    if refund.method == refund.Method.CARD:
        news = _("We've refunded %(amount)s for order %(number)s. It can take a few days to arrive.")
    else:
        news = _("We've recorded a refund of %(amount)s for order %(number)s.")
    send(
        order.email,
        _("Refund for your %(shop)s order") % names(order),
        [greeting(order.full_name), news % amount, order_link(order)],
        order.shop,
        attachments=attachment(getattr(refund, "document", None)),
    )
