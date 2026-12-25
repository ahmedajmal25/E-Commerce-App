"""Dates that matter for tax and deadlines, in the time shops and customers live by."""

from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

# Nearly all shops are in this time zone. In UTC, a sale just after midnight on
# 1 January would be dated in the old year.
SHOP_TIME = ZoneInfo("Europe/Berlin")

WITHDRAWAL_DAYS = 14
# We don't know when a parcel arrived until the shop marks the order as delivered.
LONGEST_DELIVERY = timedelta(days=30)
# A deadline on a public holiday moves to the next working day. Holidays differ by
# region, so we keep accepting withdrawals over the longest run of them, Easter.
HOLIDAYS = timedelta(days=4)


def local_day(moment):
    return moment.astimezone(SHOP_TIME).date()


def month_range(year, month):
    start = datetime(year, month, 1, tzinfo=SHOP_TIME)
    end = datetime(year + month // 12, month % 12 + 1, 1, tzinfo=SHOP_TIME)
    return start, end


def withdrawal_ends_on(order):
    """The last day to withdraw, or None while it's unknown because nothing has arrived.

    The day of arrival doesn't count, and a last day on a weekend moves to Monday.
    """
    if not order.delivered_at:
        return None
    day = local_day(order.delivered_at) + timedelta(days=WITHDRAWAL_DAYS)
    return day + timedelta(days=7 - day.weekday()) if day.weekday() >= 5 else day


def can_withdraw(order, now):
    ends_on = withdrawal_ends_on(order)
    if ends_on is None:
        if not order.shipped_at:
            return True
        ends_on = local_day(order.shipped_at + LONGEST_DELIVERY) + timedelta(days=WITHDRAWAL_DAYS)
    return now < datetime.combine(ends_on + HOLIDAYS + timedelta(days=1), time(), SHOP_TIME)
