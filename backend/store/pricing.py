"""What a cart costs. The cart page, checkout and Stripe all use this one sum."""

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

CENT = Decimal("0.01")


def money(amount):
    return Decimal(amount).quantize(CENT, ROUND_HALF_UP)


@dataclass
class Totals:
    subtotal: Decimal
    discount: Decimal
    shipping: Decimal
    tax: Decimal
    tax_included: bool
    total: Decimal


def calculate(shop, subtotal, discount_code=None, country=None, pickup=False):
    """`discount_code` must already have been checked with its problem() method.
    Without a country, this is the price for delivery in the shop's own."""
    subtotal = money(subtotal)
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

    taxable = goods + shipping
    if shop.prices_include_tax:
        tax = money(taxable - taxable / (1 + shop.tax_rate / 100))
        total = taxable
    else:
        tax = money(taxable * shop.tax_rate / 100)
        total = taxable + tax
    return Totals(subtotal, discount, shipping, tax, shop.prices_include_tax, total)
