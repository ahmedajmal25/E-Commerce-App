"""The EU-wide threshold for selling to consumers in other countries.

Above 10,000 EUR a year, net of VAT, the VAT of the customer's country applies
(Article 59c of Directive 2006/112/EC; in Germany § 3c UStG). The shop keeps
charging its own rate, so all we do is tell the owner.
"""

from datetime import datetime
from decimal import Decimal

from django.db.models import Q
from django.utils import timezone

from store.models import Order

from .dates import SHOP_TIME
from .models import Refund
from .seller import EU

THRESHOLD = Decimal(10_000)
WARN_FROM = Decimal(8_000)


def net_sales(shop, year):
    abroad = EU - {shop.country}
    orders = Order.objects.filter(
        Q(paid_at__isnull=False) | Q(shipped_at__isnull=False),
        shop=shop,
        pickup=False,
        country__in=abroad,
        created_at__gte=datetime(year, 1, 1, tzinfo=SHOP_TIME),
        created_at__lt=datetime(year + 1, 1, 1, tzinfo=SHOP_TIME),
    ).exclude(status=Order.Status.CANCELLED)
    sold = sum((order.total - order.tax for order in orders.only("total", "tax")), Decimal(0))
    refunded = sum(
        (
            Decimal(line["net"])
            for lines in Refund.objects.filter(order__in=orders).values_list("tax_lines", flat=True)
            for line in lines
        ),
        Decimal(0),
    )
    return sold - refunded


def warning(shop):
    """{"over": bool, "amount": ..., "year": ...}, or None while there's nothing to say."""
    if shop.country not in EU or shop.currency != "EUR":
        return None
    year = timezone.now().astimezone(SHOP_TIME).year
    # Passing it last year counts for all of this year too.
    for of in [year, year - 1]:
        amount = net_sales(shop, of)
        if amount > THRESHOLD:
            return {"over": True, "amount": str(amount), "year": of}
    amount = net_sales(shop, year)
    if amount >= WARN_FROM:
        return {"over": False, "amount": str(amount), "year": year}
    return None
