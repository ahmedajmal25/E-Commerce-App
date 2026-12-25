"""What a cart costs. The cart page, checkout and Stripe all use this one sum."""

from dataclasses import dataclass, field
from decimal import ROUND_FLOOR, ROUND_HALF_UP, Decimal

CENT = Decimal("0.01")


def money(amount):
    return Decimal(amount).quantize(CENT, ROUND_HALF_UP)


def share_out(amount, weights):
    """Split an amount of money in proportion to `weights`, without losing a cent.

    The cents left over from rounding down go to the parts that lost the most.
    """
    amount, total = money(amount), sum(weights)
    if not total:
        return [money(0) for _ in weights]
    exact = [amount * weight / total for weight in weights]
    parts = [value.quantize(CENT, ROUND_FLOOR) for value in exact]
    left_over = int((amount - sum(parts)) / CENT)
    by_loss = sorted(range(len(parts)), key=lambda i: parts[i] - exact[i])
    for i in by_loss[:left_over]:
        parts[i] += CENT
    return parts


@dataclass
class Totals:
    subtotal: Decimal
    discount: Decimal
    shipping: Decimal
    tax: Decimal
    tax_included: bool
    total: Decimal
    # One {rate, net, tax, gross} for each VAT rate, as text because it's kept as JSON.
    tax_lines: list = field(default_factory=list)


def calculate(shop, lines, discount_code=None, country=None, pickup=False):
    """`lines` holds an (amount, VAT rate) for each cart line. `discount_code` must
    already have been checked with its problem() method. Without a country, this is
    the price for delivery in the shop's own."""
    subtotal = money(sum(amount for amount, _rate in lines))
    discount = Decimal(0)
    if discount_code:
        if discount_code.kind == discount_code.Kind.PERCENT:
            discount = subtotal * min(discount_code.value, 100) / 100
        else:
            discount = discount_code.value
    discount = money(min(discount, subtotal))

    goods = subtotal - discount
    if pickup or not subtotal:
        shipping = money(0)
    elif country and country != shop.country:
        shipping = money(shop.shipping_fee_abroad)
    else:
        free = shop.free_shipping_over is not None and goods >= shop.free_shipping_over
        shipping = money(0 if free else shop.shipping_fee)

    tax_lines = tax_by_rate(lines, discount, shipping, shop.prices_include_tax)
    tax = sum((Decimal(line["tax"]) for line in tax_lines), money(0))
    total = goods + shipping + (0 if shop.prices_include_tax else tax)
    return Totals(subtotal, discount, shipping, tax, shop.prices_include_tax, total, tax_lines)


def tax_by_rate(lines, discount, shipping, tax_included):
    """The VAT for each rate. A discount lowers every rate's share equally, and
    shipping is taxed like the goods it brings, in proportion to their value."""
    amounts = {}
    for amount, rate in lines:
        rate = Decimal(rate).quantize(CENT)
        amounts[rate] = amounts.get(rate, 0) + amount
    rates = sorted(amounts, reverse=True)
    weights = [amounts[rate] for rate in rates]
    result = []
    for rate, amount, less, extra in zip(
        rates, weights, share_out(discount, weights), share_out(shipping, weights)
    ):
        amount = money(amount - less + extra)
        if tax_included:
            tax = money(amount - amount / (1 + rate / 100))
            net, gross = amount - tax, amount
        else:
            tax = money(amount * rate / 100)
            net, gross = amount, amount + tax
        result.append({"rate": str(rate), "net": str(net), "tax": str(tax), "gross": str(gross)})
    return result
