import logging
from email.utils import formataddr, parseaddr
from functools import wraps

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import EmailMultiAlternatives
from django.utils import translation
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from django.utils.translation import gettext as _

from business import texts

from .email_layout import Fine, Greeting, Link, Panel, absolute, find_logo, render
from .formats import country_text, day_text, money_text

logger = logging.getLogger(__name__)


def quietly(send, *args):
    """For emails about something that has already happened: a mail problem must
    not make a successful payment look like a failure."""
    try:
        send(*args)
    except Exception:
        logger.exception("Could not send an email (%s)", send.__name__)


def written_in(find_language):
    """Write the email in its reader's language, whoever caused it to be sent."""

    def decorate(function):
        @wraps(function)
        def wrapper(subject):
            with translation.override(find_language(subject)):
                return function(subject)

        return wrapper

    return decorate


def message(to, subject, paragraphs, sender, shop=None, reply_to="", attachments=()):
    """An email in plain text and HTML, in the shop's look or else the platform's."""
    subject = " ".join(subject.split())  # Names could contain line breaks.
    blocks = list(filter(None, paragraphs))
    email = EmailMultiAlternatives(
        subject=subject,
        body="\n\n".join([*blocks, sender]) + "\n",
        from_email=formataddr((" ".join(sender.split()), parseaddr(settings.DEFAULT_FROM_EMAIL)[1])),
        to=to,
        reply_to=[reply_to] if reply_to else None,
        attachments=list(attachments),
    )
    logo = find_logo(shop)
    email.attach_alternative(render(subject, blocks, shop, logo), "text/html")
    if logo:
        email.attach(logo.attachment)
    return email


def send(to, subject, paragraphs, shop=None, attachments=()):
    """Send as the shop, or as the platform when there is no shop."""
    if not to:  # Orders entered by hand don't always have an address.
        return
    name = shop.name if shop else settings.PLATFORM_NAME
    reply_to = shop.contact_email if shop else ""
    message([to], subject, paragraphs, name, shop, reply_to, attachments).send()


def greeting(name):
    return Greeting(_("Hi %(name)s,") % {"name": name})


def send_password_reset(shop, user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    # After a "#", so the token never reaches server logs or other websites.
    link = f"{shop.url if shop else settings.FRONTEND_URL}/reset-password#{uid}/{token}"
    name = shop.name if shop else settings.PLATFORM_NAME
    send(
        user.email,
        _("Reset your %(shop)s password") % {"shop": name},
        [
            greeting(user.display_name),
            _("Use this link to choose a new password. It works once, for one hour:"),
            Link(_("Choose a new password"), link),
            _("If you didn't ask for this, you can ignore this email. Your password stays the same."),
        ],
        shop,
    )


def send_confirmation(shop, user):
    """Returns the link, which development shows on the page."""
    from accounts.serializers import CONFIRM_DAYS, confirmation_token

    link = f"{shop.url if shop else settings.FRONTEND_URL}/confirm-email#{confirmation_token(user)}"
    send(
        user.email,
        _("Confirm your email address"),
        [
            # Without their name: anyone can sign up with someone else's address,
            # and shouldn't be able to send them words of their choosing.
            _("Use this link to confirm that this is your email address. It works for %(days)s days:")
            % {"days": CONFIRM_DAYS},
            Link(_("Confirm email address"), link),
            _("If you didn't create an account, you can ignore this email."),
        ],
        shop,
    )
    return link


def totals(order):
    """The rows below the items: (label, amount)."""
    rows = [(_("Subtotal"), order.subtotal)]
    if order.discount:
        rows.append((_("Discount"), -order.discount))
    if not order.pickup:
        rows.append((_("Shipping"), order.shipping))
    if not order.tax_included:
        rows.append((_("Tax"), order.tax))
    rows.append((_("Total"), order.total))
    if order.tax_included and order.tax and not order.small_business:
        rows.append((_("Includes tax of"), order.tax))
    return [(label, money_text(amount, order.currency)) for label, amount in rows]


def item_row(order, item):
    product, name, option = item.product, item.name, ""
    # The copied name ends with the option; the table shows it on its own line.
    if product and product.option and name.endswith(f" ({product.option})"):
        name, option = name.removesuffix(f" ({product.option})"), product.option
    return {
        "name": name,
        "option": option,
        "photo": absolute(order.shop, product.picture) if product else "",
        "quantity": item.quantity,
        "amount": money_text(item.subtotal, order.currency),
    }


class Summary(str):
    """What was ordered: lines in the plain text, a table in HTML."""

    kind = "summary"

    def __new__(cls, order):
        rows = [item_row(order, item) for item in order.items.select_related("product")]
        sums = totals(order)
        lines = [
            f"{row['quantity']} x {item.name}: {row['amount']}"
            for row, item in zip(rows, order.items.all())
        ]
        lines += ["", *(f"{label}: {amount}" for label, amount in sums)]
        summary = super().__new__(cls, "\n".join(lines))
        summary.rows = rows
        summary.photos = any(row["photo"] for row in rows)  # Else no column for them.
        total = next(i for i, (label, _amount) in enumerate(sums) if label == _("Total"))
        summary.before, summary.total, summary.after = sums[:total], sums[total], sums[total + 1 :]
        return summary


def destination(order):
    if order.pickup:
        return Panel("\n".join([_("Pickup at:"), order.shop.pickup_address]))
    town = f"{order.postal_code} {order.city}"
    lines = [_("Delivery address:"), order.full_name, order.address, town, country_text(order.country)]
    return Panel("\n".join(lines))


def order_link(order):
    link = f"{order.shop.url}/orders/{order.number}#{order.access_key}"
    return Link(_("See your order"), link, _("See your order: %(link)s"))


@written_in(lambda order: order.language)
def send_order_confirmation(order):
    from aftersales.legal import withdrawal_text  # It builds on this module.

    if order.paid_at:
        payment = _("Thank you! We've received your payment.")
    elif order.payment_method == order.Payment.LATER:
        payment = str(texts.WILL_PAY_LATER)
    elif order.pickup:
        payment = _("Thank you! You pay when you collect your order.")
    else:
        payment = _("Thank you! You pay when your order is delivered.")
    send(
        order.email,
        _("Your %(shop)s order %(number)s") % {"shop": order.shop.name, "number": order.number},
        [
            greeting(order.full_name),
            payment,
            Summary(order),
            destination(order),
            order.pickup and _("We'll email you when it's ready to collect."),
            order_link(order),
            Fine(withdrawal_text(order.shop, order.language)),
        ],
        order.shop,
    )


@written_in(lambda order: order.shop.language)
def send_new_order(order):
    shop = order.shop
    to = shop.contact_email or (shop.owner.email if shop.owner else "")
    if to:
        link = f"{settings.FRONTEND_URL}/dashboard/orders/{order.number}"
        placed = _("%(name)s placed an order. Payment: %(method)s.") % {
            "name": order.full_name,
            "method": order.payment_label,
        }
        send(
            to,
            _("New order %(number)s: %(total)s")
            % {"number": order.number, "total": money_text(order.total, order.currency)},
            [
                placed,
                Summary(order),
                destination(order),
                order.phone and _("Phone: %(phone)s") % {"phone": order.phone},
                order.note and _("Note: %(note)s") % {"note": order.note},
                Link(_("Open order"), link, _("Open it: %(link)s")),
            ],
        )


@written_in(lambda order: order.language)
def send_shipped(order):
    from aftersales.documents import attachment  # It builds on this module.

    names = {"shop": order.shop.name, "number": order.number}
    if order.pickup:
        subject = _("Your %(shop)s order is ready to collect") % names
        news = [_("Order %(number)s is ready for you.") % names, destination(order)]
    else:
        parcel = [
            order.carrier_name and _("Carrier: %(name)s") % {"name": order.carrier_name},
            order.tracking_number
            and _("Tracking number: %(number)s") % {"number": order.tracking_number},
        ]
        subject = _("Your %(shop)s order is on its way") % names
        news = [
            _("We've shipped order %(number)s.") % names,
            Panel("\n".join(filter(None, parcel))),
            order.tracking_link
            and Link(_("Track your parcel"), order.tracking_link, _("Follow your parcel: %(link)s")),
        ]
    invoice = order.documents.filter(kind="invoice").first()
    send(
        order.email,
        subject,
        [greeting(order.full_name), *news, order_link(order)],
        order.shop,
        attachments=attachment(invoice),
    )


@written_in(lambda order: order.language)
def send_cancelled(order):
    if order.refunded_at:
        refund = _("We've refunded %(total)s. It can take a few days to arrive.") % {
            "total": money_text(order.total, order.currency)
        }
    else:
        refund = _("You haven't been charged.")
    send(
        order.email,
        _("Your %(shop)s order was cancelled") % {"shop": order.shop.name},
        [
            greeting(order.full_name),
            _("Order %(number)s was cancelled.") % {"number": order.number} + " " + refund,
        ],
        order.shop,
    )


@written_in(lambda alert: alert.language)
def send_back_in_stock(alert):
    product = alert.product
    names = {"product": str(product)}
    send(
        alert.email,
        _("%(product)s is back in stock") % names,
        [
            _("You asked us to tell you when %(product)s is available again. It is:") % names,
            Link(_("View product"), f"{product.shop.url}/products/{product.slug}"),
            _("This is the only email we'll send about it."),
        ],
        product.shop,
    )


@written_in(lambda shop: shop.language)
def send_trial_ending(shop):
    link = f"{settings.FRONTEND_URL}/dashboard/billing"
    send(
        shop.owner.email,
        _("Your free trial ends on %(day)s") % {"day": day_text(shop.trial_ends_at)},
        [
            _("After that, %(shop)s stays visible but can't take orders.") % {"shop": shop.name},
            Link(_("Subscribe"), link, _("Subscribe to keep selling: %(link)s")),
        ],
    )
