"""The price per kg, litre or metre, which EU shops have to show next to the price."""

import re
from decimal import ROUND_HALF_UP, Decimal

from django.db import models

SMALLEST = Decimal("0.001")


class ContentUnit(models.TextChoices):
    G = "g", "g"
    KG = "kg", "kg"
    ML = "ml", "ml"
    L = "l", "l"
    CM = "cm", "cm"
    M = "m", "m"
    M2 = "m2", "m²"


# unit: (the unit its price is shown for, how many of it make one)
BASE = {
    "g": ("kg", 1000), "kg": ("kg", 1), "ml": ("l", 1000), "l": ("l", 1),
    "cm": ("m", 100), "m": ("m", 1), "m2": ("m2", 1),
}  # fmt: skip

NAMES = {
    "g": "g", "gr": "g", "gramm": "g", "gram": "g", "grams": "g", "gramme": "g", "grammes": "g",
    "gramos": "g", "kg": "kg", "kilo": "kg", "kilogramm": "kg", "ml": "ml", "cl": "cl", "l": "l",
    "lt": "l", "ltr": "l", "liter": "l", "litre": "l", "litres": "l", "litro": "l", "litros": "l",
    "cm": "cm", "m": "m", "meter": "m", "metre": "m", "metres": "m", "metro": "m", "metros": "m",
    "m2": "m2", "m²": "m2", "qm": "m2",
}  # fmt: skip


def unit_price(price, amount, unit):
    """{"price", "per"} or None. The law exempts packs under 10 g or 10 ml, and packs
    of exactly one kg, l or m, where it would repeat the price."""
    if not amount or unit not in BASE:
        return None
    per, parts = BASE[unit]
    if amount == parts or (unit in {"g", "ml"} and amount < 10):
        return None
    result = (price * parts / amount).quantize(Decimal("0.01"), ROUND_HALF_UP)
    return {"price": str(result), "per": per}


def content_text(amount, unit):
    return f"{amount.normalize():f} {unit}" if amount and unit else ""


def parse_content(text, header=""):
    """(amount, unit) from "500 g" or "6 x 0,33 l", or None. A column headed
    "Content (ml)" may have plain numbers in it."""
    match = re.fullmatch(
        r"(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*([a-zA-Z]+[2²]?)?\.?", text.strip()
    )
    if not match:
        return None
    packs, number, unit = match.groups()
    if not unit and (in_header := re.search(r"[(\[]\s*([a-zA-Z]+[2²]?)\s*[)\]]", header)):
        unit = in_header[1]
    unit = NAMES.get((unit or "").lower())
    if not unit:
        return None
    amount = Decimal(number.replace(",", ".")) * int(packs or 1)
    if unit == "cl":
        amount, unit = amount * 10, "ml"
    amount = amount.quantize(SMALLEST, ROUND_HALF_UP)
    return (amount, unit) if 0 < amount < 10_000_000 else None
