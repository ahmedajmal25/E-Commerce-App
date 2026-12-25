"""Amounts, dates and countries, written the way the current language does."""

from babel import Locale
from babel.dates import format_date
from babel.numbers import format_currency
from django.utils.translation import get_language


def language():
    return (get_language() or "en")[:2]


def money_text(amount, currency):
    # A plain space, because some mail programs show the other kind as a symbol.
    return format_currency(amount, currency, locale=language()).replace("\xa0", " ").replace("\u202f", " ")


def day_text(moment):
    return format_date(moment, "d MMMM", locale=language())


def country_text(code):
    return Locale(language()).territories.get(code, code)
