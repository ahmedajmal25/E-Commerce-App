"""Work that happens in the background. `manage.py run_jobs` does all of it."""

import logging
from datetime import timedelta

from django.utils import timezone

from business.jobs import run_business_jobs

from . import emails
from .checkout import PAYMENT_WINDOW, PaymentUnavailable, refresh_payment
from .models import ListDraft, Order, Shop, StockAlert

logger = logging.getLogger(__name__)


def release_unpaid_orders():
    """Close abandoned checkouts and return their stock."""
    cutoff = timezone.now() - PAYMENT_WINDOW
    for order in Order.objects.filter(status=Order.Status.PENDING, created_at__lt=cutoff):
        try:
            refresh_payment(order, abandon=True)
        except PaymentUnavailable:
            logger.warning("%s: couldn't reach Stripe, will retry next time", order.number)


def send_stock_alerts(shop=None):
    alerts = StockAlert.objects.filter(
        product__stock__gt=0,
        product__is_active=True,
        product__shop__is_published=True,
        product__shop__suspension=None,
    )
    if shop:
        alerts = alerts.filter(product__shop=shop)
    for alert in alerts.select_related("product__shop"):
        # Deleting first means nobody is emailed twice, even if two jobs overlap.
        if StockAlert.objects.filter(pk=alert.pk).delete()[0]:
            emails.quietly(emails.send_back_in_stock, alert)


def send_trial_reminders():
    now = timezone.now()
    ending = Shop.objects.filter(
        plan=Shop.Plan.TRIALING,
        trial_reminder_sent=False,
        owner__isnull=False,
        trial_ends_at__gt=now,
        trial_ends_at__lte=now + timedelta(days=3),
    )
    for shop in ending.select_related("owner"):
        if Shop.objects.filter(pk=shop.pk, trial_reminder_sent=False).update(
            trial_reminder_sent=True
        ):
            emails.quietly(emails.send_trial_ending, shop)


def delete_old_drafts():
    ListDraft.objects.filter(created_at__lt=timezone.now() - timedelta(days=7)).delete()


def run_all():
    delete_old_drafts()
    release_unpaid_orders()
    send_stock_alerts()
    send_trial_reminders()
    run_business_jobs()
