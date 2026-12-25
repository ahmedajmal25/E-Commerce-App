"""What staff can do to a shop. Each action can safely be repeated, and is logged."""

from datetime import datetime, time, timedelta, timezone as tz

import stripe
from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError

from store.billing import PaymentUnavailable
from store.checkout import stripe_client
from store.emails import quietly
from store.models import Shop

from . import emails
from .models import LogEntry, Suspension

Plan, Action = Shop.Plan, LogEntry.Action
LONGEST_TRIAL = timedelta(days=365)


def log(staff, shop, action, **details):
    LogEntry.objects.create(
        staff_email=staff.email, shop_id=shop.pk, shop_name=shop.name, action=action, details=details
    )


def locked(shop):
    return Shop.objects.select_for_update().get(pk=shop.pk)


@transaction.atomic
def set_trial(staff, shop, last_day):
    """Takes a date instead of a number of days, so a double click adds nothing."""
    shop = locked(shop)
    if shop.plan in {Plan.ACTIVE, Plan.PAST_DUE}:
        raise ValidationError({"detail": _("This shop already has a plan.")})
    end = datetime.combine(last_day, time(23, 59, 59), tz.utc)
    if not timezone.now() < end < timezone.now() + LONGEST_TRIAL:
        raise ValidationError({"last_day": _("Choose a day within the next year.")})
    if (shop.plan, shop.trial_ends_at) == (Plan.TRIALING, end):
        return
    log(
        staff, shop, Action.TRIAL_SET,
        last_day=last_day.isoformat(), before=shop.trial_ends_at.date().isoformat(), plan=shop.plan,
    )  # fmt: skip
    shop.plan, shop.trial_ends_at, shop.trial_reminder_sent = Plan.TRIALING, end, False
    shop.save(update_fields=["plan", "trial_ends_at", "trial_reminder_sent"])


@transaction.atomic
def make_complimentary(staff, shop):
    shop = locked(shop)
    if shop.plan == Plan.COMPLIMENTARY:
        return
    if shop.plan in {Plan.ACTIVE, Plan.PAST_DUE} and shop.stripe_subscription_id:
        cancel_subscription(shop)  # Or the owner would go on paying.
    log(staff, shop, Action.MADE_COMPLIMENTARY, plan=shop.plan)
    shop.plan = Plan.COMPLIMENTARY
    shop.save(update_fields=["plan"])


def cancel_subscription(shop):
    try:
        stripe_client().v1.subscriptions.cancel(shop.stripe_subscription_id)
    except stripe.StripeError as error:
        if error.code != "resource_missing":  # It had already ended.
            raise PaymentUnavailable(
                _("Stripe couldn't cancel the shop's subscription, so nothing was changed.")
            ) from error


@transaction.atomic
def suspend(staff, shop, ground, reason):
    shop = locked(shop)
    suspension, is_new = Suspension.objects.get_or_create(
        shop=shop, defaults={"ground": ground, "reason": reason}
    )
    if is_new:
        log(staff, shop, Action.SUSPENDED, ground=ground, reason=reason)
        transaction.on_commit(lambda: quietly(emails.send_suspended, suspension))


@transaction.atomic
def reopen(staff, shop):
    shop = locked(shop)
    if Suspension.objects.filter(shop=shop).delete()[0]:
        log(staff, shop, Action.REOPENED)
        shop = Shop.objects.get(pk=shop.pk)
        transaction.on_commit(lambda: quietly(emails.send_reopened, shop))
