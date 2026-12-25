"""Sales for any period, on a cash basis.

A sale counts on the day it was paid, a refund on the day it was made, both in the
shop's own time. So the figures add up to the money that moved, to the cent.
"""

from datetime import datetime, time, timedelta
from decimal import Decimal

from django.db.models import Q, Sum
from django.utils import timezone

from aftersales.models import Refund
from store.models import Order
from store.pricing import money
from store.shipping import country_name

from .times import shop_time

ZERO = Decimal("0.00")
SECTIONS = ["days", "products", "categories", "countries", "payments", "vat", "entries"]


class Entry:
    """Money in (a sale) or out (a refund)."""

    def __init__(self, order, when, gross, tax_lines, is_refund):
        self.order, self.when, self.is_refund = order, when, is_refund
        sign = -1 if is_refund else 1
        self.gross = sign * gross
        self.lines = [
            (str(line["rate"]), *(sign * Decimal(line[part]) for part in ["net", "tax", "gross"]))
            for line in tax_lines
        ]
        self.tax = sum((tax for _rate, _net, tax, _gross in self.lines), ZERO)


def with_items(orders):
    return orders.prefetch_related("items__product__category", "refunds", "returns__items")


def entries(shop, start, end):
    paid = with_items(shop.orders.filter(paid_at__gte=start, paid_at__lt=end))
    found = [Entry(o, o.paid_at, o.total, o.tax_lines, False) for o in paid]
    refunds = Refund.objects.filter(
        order__shop=shop, order__paid_at__isnull=False, created_at__gte=start, created_at__lt=end
    ).select_related("order")
    found += [Entry(r.order, r.created_at, r.amount, r.tax_lines, True) for r in refunds]
    # Orders marked as refunded without a record of the amount, from before refunds had one.
    marked = shop.orders.filter(paid_at__isnull=False, refunded_at__gte=start, refunded_at__lt=end)
    for order in marked.prefetch_related("refunds"):
        records = list(order.refunds.all())
        rest = order.total - sum((r.amount for r in records), ZERO)
        if rest > 0:
            lines = remaining_lines(order, records)
            found.append(Entry(order, order.refunded_at, rest, lines, True))
    return sorted(found, key=lambda entry: (entry.when, entry.order.number))


def remaining_lines(order, records):
    left = {str(l["rate"]): {p: Decimal(l[p]) for p in ["net", "tax", "gross"]} for l in order.tax_lines}
    for record in records:
        for line in record.tax_lines:
            for part in ["net", "tax", "gross"]:
                left[str(line["rate"])][part] -= Decimal(line[part])
    return [{"rate": rate, **parts} for rate, parts in left.items()]


def add_up(found):
    sales = [e for e in found if not e.is_refund]
    refunds = [e for e in found if e.is_refund]
    total = lambda rows, name: sum((getattr(e, name) for e in rows), ZERO)
    return {
        "orders": len(sales),
        "sales": total(sales, "gross"),
        "refunds": -total(refunds, "gross"),
        "revenue": total(found, "gross"),
        "tax": total(found, "tax"),
        "shipping": sum((e.order.shipping for e in sales), ZERO),
        "discounts": sum((e.order.discount for e in sales), ZERO),
    }


def grouped(found, key):
    groups = {}
    for entry in found:
        groups.setdefault(key(entry), []).append(entry)
    return groups


def money_row(found):
    totals = add_up(found)
    return {name: totals[name] for name in ["orders", "sales", "refunds", "revenue", "tax"]}


def by_vat(found):
    rates = {}
    for entry in found:
        for rate, net, tax, gross in entry.lines:
            row = rates.setdefault(rate, {"rate": rate, "net": ZERO, "tax": ZERO, "gross": ZERO})
            row["net"] += net
            row["tax"] += tax
            row["gross"] += gross
    return sorted(rates.values(), key=lambda row: -Decimal(row["rate"]))


def units(found, start, end):
    """[(item, quantity)] sold, and given back, in the period. A refund of an amount
    that isn't for particular items is only in the money figures."""
    moved = []
    for entry in found:
        order = entry.order
        items = list(order.items.all())
        if not entry.is_refund:
            moved += [(item, item.quantity) for item in items]
            continue
        returned = {}
        for request in order.returns.all():
            if request.status == "refunded" and any(r.return_request_id == request.pk for r in order.refunds.all()):
                for line in request.items.all():
                    returned[line.order_item_id] = returned.get(line.order_item_id, 0) + line.quantity
        record = next((r for r in order.refunds.all() if r.created_at == entry.when), None)
        if record and record.return_request_id:
            back = next(r for r in order.returns.all() if r.pk == record.return_request_id)
            by_id = {item.pk: item for item in items}
            moved += [(by_id[line.order_item_id], -line.quantity) for line in back.items.all()]
        elif order.refunded_at and record_is_last(order, record):
            moved += [(item, returned.get(item.pk, 0) - item.quantity) for item in items]
    return moved


def record_is_last(order, record):
    records = list(order.refunds.all())
    return not records or record == records[-1]


def by_goods(moved, key):
    rows = {}
    for item, quantity in moved:
        name = key(item)
        row = rows.setdefault(name, {"name": name, "quantity": 0, "amount": ZERO})
        row["quantity"] += quantity
        row["amount"] += item.price * quantity
    return sorted(rows.values(), key=lambda row: (-row["amount"], row["name"]))


def category_of(item):
    return item.product.category.name if item.product else ""


def bounds(first, last):
    """The moments the days `first` to `last` begin and end, in the current time zone."""
    start = timezone.make_aware(datetime.combine(first, time()))
    return start, timezone.make_aware(datetime.combine(last + timedelta(days=1), time()))


def report(shop, first, last, language="en"):
    with shop_time(shop):
        start, end = bounds(first, last)
        found = entries(shop, start, end)
        days = (last - first).days + 1
        before = bounds(first - timedelta(days=days), first - timedelta(days=1))
        previous = add_up(entries(shop, *before))
        by_day = grouped(found, lambda e: timezone.localtime(e.when).date())
        labels = dict(Order.Payment.choices)
        country = lambda e: e.order.country or shop.country
        moved = units(found, start, end)
        unpaid = shop.orders.filter(
            Q(status__in=["confirmed", "shipped", "delivered"]),
            paid_at=None, refunded_at=None, created_at__gte=start, created_at__lt=end,
        )  # fmt: skip
        return {
            "from": first,
            "to": last,
            "currency": shop.currency,
            "current": add_up(found),
            "previous": previous,
            "unpaid": {"orders": unpaid.count(), "total": money(unpaid.aggregate(s=Sum("total"))["s"] or 0)},
            "days": [
                {"date": day, **money_row(by_day.get(day, []))}
                for day in (first + timedelta(days=n) for n in range(days))
            ],
            "products": by_goods(moved, lambda item: item.name),
            "categories": by_goods(moved, category_of),
            "countries": [
                {"code": code, "name": country_name(code, language), **money_row(rows)}
                for code, rows in sorted(grouped(found, country).items())
            ],
            "payments": [
                {"method": method, "name": str(labels.get(method, method)), **money_row(rows)}
                for method, rows in sorted(grouped(found, lambda e: e.order.payment_method).items())
            ],
            "vat": by_vat(found),
            "entries": [
                {
                    "date": timezone.localtime(e.when).date(),
                    "number": e.order.number,
                    "type": "refund" if e.is_refund else "sale",
                    "amount": e.gross,
                    "tax": e.tax,
                    "payment": e.order.payment_method,
                }
                for e in found
            ],
        }
