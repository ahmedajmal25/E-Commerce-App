import logging
from email.utils import formataddr, parseaddr

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import EmailMessage
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

logger = logging.getLogger(__name__)


def quietly(send, *args):
    """For emails about something that has already happened: a mail problem must
    not make a successful payment look like a failure."""
    try:
        send(*args)
    except Exception:
        logger.exception("Could not send an email (%s)", send.__name__)


def send(to, subject, body, shop=None):
    """Send as the shop, or as the platform when there is no shop."""
    name = shop.name if shop else settings.PLATFORM_NAME
    EmailMessage(
        subject=" ".join(subject.split()),  # Names could contain line breaks.
        body=f"{body.strip()}\n\n{name}\n",
        from_email=formataddr((" ".join(name.split()), parseaddr(settings.DEFAULT_FROM_EMAIL)[1])),
        to=[to],
        reply_to=[shop.contact_email] if shop and shop.contact_email else None,
    ).send()


def send_password_reset(shop, user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    # After a "#", so the token never reaches server logs or other websites.
    link = f"{shop.url if shop else settings.FRONTEND_URL}/reset-password#{uid}/{token}"
    send(
        user.email,
        f"Reset your {shop.name if shop else settings.PLATFORM_NAME} password",
        f"""Hi {user.display_name},

Use this link to choose a new password. It works once, for one hour:

{link}

If you didn't ask for this, you can ignore this email. Your password stays the same.""",
        shop,
    )


def summary(order):
    def line(label, amount):
        return f"{label}: {amount} {order.currency}"

    lines = [line(f"{item.quantity} x {item.name}", item.subtotal) for item in order.items.all()]
    lines += ["", line("Subtotal", order.subtotal)]
    if order.discount:
        lines.append(line("Discount", -order.discount))
    lines.append(line("Shipping", order.shipping))
    if not order.tax_included:
        lines.append(line("Tax", order.tax))
    lines.append(line("Total", order.total))
    if order.tax_included and order.tax:
        lines.append(line("Includes tax of", order.tax))
    return "\n".join(lines)


def address(order):
    return "\n".join(
        [order.full_name, order.address, f"{order.postal_code} {order.city}", order.country]
    )


def order_link(order):
    return f"{order.shop.url}/orders/{order.number}#{order.access_key}"


def send_order_confirmation(order):
    paid = order.payment_method == order.Payment.CARD
    send(
        order.email,
        f"Your {order.shop.name} order {order.number}",
        f"""Hi {order.full_name},

Thank you! {"We've received your payment." if paid else "You pay when your order is delivered."}

{summary(order)}

Delivery address:
{address(order)}

See your order: {order_link(order)}""",
        order.shop,
    )


def send_new_order(order):
    shop = order.shop
    to = shop.contact_email or (shop.owner.email if shop.owner else "")
    if to:
        send(
            to,
            f"New order {order.number}: {order.total} {order.currency}",
            f"""{order.full_name} placed an order ({order.get_payment_method_display().lower()}).

{summary(order)}

Ship to:
{address(order)}
{f"{chr(10)}Note: {order.note}{chr(10)}" if order.note else ""}
Open it: {settings.FRONTEND_URL}/dashboard/orders/{order.number}""",
        )


def send_shipped(order):
    tracking = "\n".join(
        filter(None, [order.tracking_number and f"Tracking: {order.tracking_number}", order.tracking_url])
    )
    send(
        order.email,
        f"Your {order.shop.name} order is on its way",
        f"""Hi {order.full_name},

We've shipped order {order.number}.

{tracking}

See your order: {order_link(order)}""",
        order.shop,
    )


def send_cancelled(order):
    refund = (
        f"We've refunded {order.total} {order.currency}. It can take a few days to arrive."
        if order.refunded_at
        else "You haven't been charged."
    )
    send(
        order.email,
        f"Your {order.shop.name} order was cancelled",
        f"Hi {order.full_name},\n\nOrder {order.number} was cancelled. {refund}",
        order.shop,
    )


def send_back_in_stock(alert):
    product = alert.product
    send(
        alert.email,
        f"{product} is back in stock",
        f"""You asked us to tell you when {product} is available again. It is:

{product.shop.url}/products/{product.slug}

This is the only email we'll send about it.""",
        product.shop,
    )


def send_trial_ending(shop):
    send(
        shop.owner.email,
        f"Your free trial ends on {shop.trial_ends_at:%d %B}",
        f"""After that, {shop.name} stays visible but can't take orders.

Subscribe to keep selling: {settings.FRONTEND_URL}/dashboard/billing""",
    )
