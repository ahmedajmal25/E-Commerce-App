import logging
from email.utils import formataddr, parseaddr
from functools import wraps

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import EmailMessage
from django.utils import translation
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from django.utils.translation import gettext as _

from business import texts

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


def send(to, subject, paragraphs, shop=None, attachments=()):
    """Send as the shop, or as the platform when there is no shop."""
    if not to:  # Orders entered by hand don't always have an address.
        return
    name = shop.name if shop else settings.PLATFORM_NAME
    EmailMessage(
        subject=" ".join(subject.split()),  # Names could contain line breaks.
        body="\n\n".join([*filter(None, paragraphs), name]) + "\n",
        from_email=formataddr((" ".join(name.split()), parseaddr(settings.DEFAULT_FROM_EMAIL)[1])),
        to=[to],
        reply_to=[shop.contact_email] if shop and shop.contact_email else None,
        attachments=list(attachments),
    ).send()


def greeting(name):
    return _("Hi %(name)s,") % {"name": name}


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
            link,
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
            link,
            _("If you didn't create an account, you can ignore this email."),
        ],
        shop,
    )
    return link


def summary(order):
    def line(label, amount):
        return f"{label}: {money_text(amount, order.currency)}"

    lines = [line(f"{item.quantity} x {item.name}", item.subtotal) for item in order.items.all()]
    lines += ["", line(_("Subtotal"), order.subtotal)]
    if order.discount:
        lines.append(line(_("Discount"), -order.discount))
    if not order.pickup:
        lines.append(line(_("Shipping"), order.shipping))
    if not order.tax_included:
        lines.append(line(_("Tax"), order.tax))
    lines.append(line(_("Total"), order.total))
    if order.tax_included and order.tax and not order.small_business:
        lines.append(line(_("Includes tax of"), order.tax))
    return "\n".join(lines)


def destination(order):
    if order.pickup:
        return "\n".join([_("Pickup at:"), order.shop.pickup_address])
    town = f"{order.postal_code} {order.city}"
    return "\n".join(
        [_("Delivery address:"), order.full_name, order.address, town, country_text(order.country)]
    )


def order_link(order):
    link = f"{order.shop.url}/orders/{order.number}#{order.access_key}"
    return _("See your order: %(link)s") % {"link": link}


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
            summary(order),
            destination(order),
            order.pickup and _("We'll email you when it's ready to collect."),
            order_link(order),
            withdrawal_text(order.shop, order.language),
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
                summary(order),
                destination(order),
                order.note and _("Note: %(note)s") % {"note": order.note},
                _("Open it: %(link)s") % {"link": link},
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
        tracking = [
            order.carrier_name and _("Carrier: %(name)s") % {"name": order.carrier_name},
            order.tracking_number
            and _("Tracking number: %(number)s") % {"number": order.tracking_number},
            order.tracking_link and _("Follow your parcel: %(link)s") % {"link": order.tracking_link},
        ]
        subject = _("Your %(shop)s order is on its way") % names
        news = [_("We've shipped order %(number)s.") % names, "\n".join(filter(None, tracking))]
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
            f"{product.shop.url}/products/{product.slug}",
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
            _("Subscribe to keep selling: %(link)s") % {"link": link},
        ],
    )
