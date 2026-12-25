"""Two separate flows of money: shop owners paying for their plan, and shops
connecting their own Stripe account so that shoppers pay them directly."""

import logging

import stripe
from django.conf import settings
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError

from .checkout import PaymentUnavailable, stripe_client
from .models import Shop

logger = logging.getLogger(__name__)

Plan = Shop.Plan
PLAN_FOR_STRIPE_STATUS = {
    "active": Plan.ACTIVE,
    "trialing": Plan.ACTIVE,
    "past_due": Plan.PAST_DUE,
    "canceled": Plan.CANCELLED,
    "unpaid": Plan.CANCELLED,
    "incomplete_expired": Plan.CANCELLED,
}


def dashboard(page):
    return f"{settings.FRONTEND_URL}/dashboard/{page}"


def call_stripe(action):
    try:
        return action(stripe_client().v1)
    except stripe.StripeError as error:
        logger.exception("A Stripe request failed")
        raise PaymentUnavailable(_("We couldn't reach Stripe. Please try again.")) from error


def subscribe(shop):
    """The address where the owner can pay for their plan."""
    if shop.plan in {Plan.ACTIVE, Plan.PAST_DUE, Plan.COMPLIMENTARY}:
        raise ValidationError({"detail": _("This shop already has a plan.")})
    if settings.DEMO_PAYMENTS:
        shop.plan = Plan.ACTIVE
        shop.save(update_fields=["plan"])
        return dashboard("billing")
    if not settings.STRIPE_SECRET_KEY or not settings.STRIPE_PLAN_PRICE:
        raise PaymentUnavailable(_("Subscriptions have not been set up yet."))
    customer = (
        {"customer": shop.stripe_customer_id}
        if shop.stripe_customer_id
        else {"customer_email": shop.owner.email}
    )
    session = call_stripe(
        lambda api: api.checkout.sessions.create(
            params={
                "mode": "subscription",
                "line_items": [{"price": settings.STRIPE_PLAN_PRICE, "quantity": 1}],
                "subscription_data": {"metadata": {"shop": str(shop.pk)}},
                "success_url": dashboard("billing"),
                "cancel_url": dashboard("billing"),
                **customer,
            }
        )
    )
    return session.url


def portal(shop):
    """Stripe's own page for changing the card, invoices and cancelling."""
    if not shop.stripe_customer_id:
        raise ValidationError({"detail": _("There is no subscription to manage yet.")})
    session = call_stripe(
        lambda api: api.billing_portal.sessions.create(
            params={"customer": shop.stripe_customer_id, "return_url": dashboard("billing")}
        )
    )
    return session.url


def sync_subscription(subscription):
    """Called by the webhook. Events can arrive out of order, so ask for the latest."""
    latest = call_stripe(lambda api: api.subscriptions.retrieve(subscription.id))
    shop_id = getattr(latest.metadata, "shop", None)
    shop = Shop.objects.filter(pk=shop_id).first() if str(shop_id or "").isdigit() else None
    plan = PLAN_FOR_STRIPE_STATUS.get(latest.status)
    if shop is None or plan is None or shop.plan == Plan.COMPLIMENTARY:
        return
    is_current = shop.stripe_subscription_id in {"", latest.id}
    if not is_current and plan == Plan.CANCELLED:
        return  # An old subscription ended after a new one began.
    shop.plan = plan
    shop.stripe_customer_id = latest.customer
    shop.stripe_subscription_id = latest.id
    shop.save(update_fields=["plan", "stripe_customer_id", "stripe_subscription_id"])


def connect(shop):
    """The address where the owner links or creates their Stripe account."""
    if not settings.STRIPE_SECRET_KEY:
        raise ValidationError(
            {"detail": _("Stripe isn't set up on this server. Card payments use a demo page.")}
            if settings.DEMO_PAYMENTS
            else {"detail": _("Card payments have not been set up yet.")}
        )
    if not shop.stripe_account_id:
        account = call_stripe(
            lambda api: api.accounts.create(
                params={"type": "standard", "email": shop.owner.email},
                # Stops a double click from making two accounts; reconnecting later still can.
                options={"idempotency_key": f"account-{shop.pk}-{timezone.now():%Y%m%d}"},
            )
        )
        shop.stripe_account_id = account.id
        shop.save(update_fields=["stripe_account_id"])
    link = call_stripe(
        lambda api: api.account_links.create(
            params={
                "account": shop.stripe_account_id,
                "refresh_url": dashboard("payments"),
                "return_url": dashboard("payments?connected=1"),
                "type": "account_onboarding",
            }
        )
    )
    return link.url


def refresh_account(shop):
    if shop.stripe_account_id and settings.STRIPE_SECRET_KEY:
        sync_account(call_stripe(lambda api: api.accounts.retrieve(shop.stripe_account_id)))
        shop.refresh_from_db()


def disconnect(account_id):
    """The owner removed our access in Stripe, so cards can't be taken any more."""
    Shop.objects.filter(stripe_account_id=account_id).update(
        stripe_account_id="", stripe_ready=False
    )


def sync_account(account):
    Shop.objects.filter(stripe_account_id=account.id).update(
        stripe_ready=bool(account.charges_enabled)
    )
