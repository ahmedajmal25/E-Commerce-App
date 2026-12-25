"""What each part of an order cost in the end, and how a refund divides by VAT rate."""

from decimal import Decimal

from store.pricing import CENT, money, share_out


def by_rate(lines, field="gross"):
    """{VAT rate: amount} of tax lines, which may name a rate more than once."""
    result = {}
    for line in lines:
        rate = Decimal(line["rate"])
        result[rate] = result.get(rate, 0) + Decimal(line[field])
    return result


def paid_for(order):
    """({order item id: amount}, {VAT rate: shipping}) as paid, after the discount and
    with VAT. Together they are exactly the order's total."""
    goods = {}
    for item in order.items.all():
        goods.setdefault(item.tax_rate.quantize(CENT), []).append(item)
    gross = by_rate(order.tax_lines)
    rates = list(gross)
    values = [sum(item.subtotal for item in goods.get(rate, [])) for rate in rates]
    items, shipping = {}, {}
    for rate, value, less, extra in zip(
        rates, values, share_out(order.discount, values), share_out(order.shipping, values)
    ):
        for_goods, shipping[rate] = share_out(gross[rate], [value - less, extra])
        shares = share_out(for_goods, [item.subtotal for item in goods.get(rate, [])])
        items |= {item.pk: share for item, share in zip(goods.get(rate, []), shares)}
    return items, shipping


def value_of(order, quantities, earlier):
    """{VAT rate: amount} for some of an order's items. `earlier` holds how many of
    each were counted before, so returning three one by one gives the full price."""
    paid, _shipping = paid_for(order)
    result = {}
    for item in order.items.all():
        start = earlier.get(item.pk, 0)
        end = start + quantities.get(item.pk, 0)
        amount = money(paid[item.pk] * end / item.quantity) - money(
            paid[item.pk] * start / item.quantity
        )
        rate = item.tax_rate.quantize(CENT)
        result[rate] = result.get(rate, 0) + amount
    return result


def divide_refund(order, refunded_lines, amount, wanted=None):
    """The tax lines of a refund. `wanted` says what it's for, as {VAT rate: amount};
    without it, every rate gets its share. No rate is credited more than it was charged."""
    gross, tax = by_rate(order.tax_lines), by_rate(order.tax_lines, "tax")
    gross_before, tax_before = by_rate(refunded_lines), by_rate(refunded_lines, "tax")
    room = {rate: gross[rate] - gross_before.get(rate, 0) for rate in gross}
    weights = [(wanted or {}).get(rate, 0) for rate in gross]
    if not any(weights):
        weights = list(room.values())
    parts = {
        rate: min(part, room[rate]) for rate, part in zip(gross, share_out(amount, weights))
    }
    for rate in gross:
        parts[rate] += min(amount - sum(parts.values()), room[rate] - parts[rate])

    lines = []
    for rate, part in parts.items():
        if part:
            # Worked out from the running total, so the last refund ends at the exact tax.
            so_far = gross_before.get(rate, 0) + part
            part_tax = money(tax[rate] * so_far / gross[rate]) - tax_before.get(rate, 0)
            lines.append(
                {"rate": str(rate), "net": str(part - part_tax), "tax": str(part_tax), "gross": str(part)}
            )
    return lines
