"""How much AI a shop and the whole site may use in a day.

The counts are in the database, because the API runs as several processes that
share no memory. "Is there room?" and "add one" are a single UPDATE, so two
requests at once can't both take the last place.
"""

from django.conf import settings
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from .models import DailyUse


class LimitReached(Exception):
    def __init__(self, whole_site):
        self.whole_site = whole_site
        super().__init__("site" if whole_site else "shop")


def limit_for(shop):
    return settings.AI_DRAFTS_PER_SHOP if shop else settings.AI_REQUESTS_PER_DAY


def today():
    return timezone.now().date()


def left(shop=None):
    row = DailyUse.objects.filter(shop=shop, day=today()).first()
    return max(0, limit_for(shop) - (row.used if row else 0))


def take(shop=None):
    """Count one draft for this shop or, without a shop, one request to the AI."""
    row, _created = DailyUse.objects.get_or_create(shop=shop, day=today())
    if not DailyUse.objects.filter(pk=row.pk, used__lt=limit_for(shop)).update(used=F("used") + 1):
        raise LimitReached(whole_site=shop is None)


@transaction.atomic
def take_draft(shop):
    """A draft and its first request: both are counted, or neither."""
    take(shop)
    take()
