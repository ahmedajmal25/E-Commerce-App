"""Background work, started by store/jobs.py."""

from datetime import time, timedelta

from django.db.models import Q
from django.utils import timezone

from store.emails import quietly
from store.models import Shop

from .emails import send_low_stock
from .models import StockSettings, Submission
from .stock import low_stock
from .times import shop_time

MORNING = time(7)


def run_business_jobs():
    send_low_stock_emails()
    Submission.objects.filter(created_at__lt=timezone.now() - timedelta(days=7)).delete()


def send_low_stock_emails():
    """At most one email per shop a day, in the morning, and only if a product has
    run low that the last email didn't mention."""
    shops = Shop.objects.filter(is_published=True).exclude(stock_settings__low_stock_email=False)
    for shop in shops.select_related("owner"):
        if shop.plan_is_current:
            check_shop(shop)


def check_shop(shop):
    with shop_time(shop):
        now = timezone.localtime()
    today = now.date()
    settings = StockSettings.of(shop)
    low = list(low_stock(shop))
    ids = {product.pk for product in low}
    known = set(settings.emailed_products)
    if ids <= known:
        if ids != known:  # Some are back, so tell the owner if they run low again.
            settings.emailed_products = sorted(ids)
            settings.save(update_fields=["emailed_products"])
        return
    if now.time() < MORNING or settings.emailed_on == today:
        return
    if not settings.pk:
        settings, _created = StockSettings.objects.get_or_create(shop=shop)
    claimed = StockSettings.objects.filter(
        Q(emailed_on=None) | ~Q(emailed_on=today), pk=settings.pk
    ).update(emailed_on=today, emailed_products=sorted(ids))
    if claimed:  # Only one of two overlapping jobs gets here.
        quietly(send_low_stock, (shop, low))
