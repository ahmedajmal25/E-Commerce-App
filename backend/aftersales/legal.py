"""The shop's legal pages. Until an owner changes one, it's written from the shop's
own settings. They are starting templates, not legal advice.

A template is plain text. A paragraph that starts with [flag] or [!flag] is only
included when that is true or not true of the shop. Lines starting "## " are headings;
one directly above such a paragraph always stays.
"""

import re
from pathlib import Path

from django.utils import translation
from django.utils.translation import gettext as _

from store.formats import country_text, language, money_text

from .models import LegalPage
from .seller import seller_of

TEMPLATES = Path(__file__).parent / "legal_texts"
Kind = LegalPage.Kind


def titles():
    return {kind.value: str(kind.label) for kind in Kind}


def withdraw_url(shop):
    return f"{shop.url}/withdraw"


def address_line(seller):
    town = f"{seller.postal_code} {seller.city}".strip()
    parts = [seller.address, town, seller.country and country_text(seller.country)]
    return ", ".join(filter(None, parts))


def values(shop):
    """What the templates can mention: (texts, flags)."""
    seller = seller_of(shop)
    missing = f"[{_('please fill in')}]"

    def money(amount):
        return money_text(amount, shop.currency)

    address = address_line(seller) or missing
    name = seller.legal_name or missing
    texts = {
        "shop": shop.name,
        "name": name,
        "representative": seller.representative,
        "address": address,
        "email": seller.email or missing,
        "phone": seller.phone,
        "vat_id": seller.vat_id,
        "register": seller.register_entry,
        "url": shop.url,
        "withdraw_url": withdraw_url(shop),
        "return_address": seller.return_address or f"{name}, {address}",
        "shipping_fee": money(shop.shipping_fee),
        "free_over": money(shop.free_shipping_over or 0),
        "abroad_fee": money(shop.shipping_fee_abroad),
        "country": country_text(shop.country),
        "countries": ", ".join(country_text(code) for code in shop.ships_to[1:]),
        "days": "–".join(
            str(day)
            for day in dict.fromkeys([shop.delivery_days_min, shop.delivery_days_max])
            if day is not None
        ),
        "pickup_address": shop.pickup_address,
    }
    methods = shop.payment_methods or ["card"]
    flags = {
        "phone": bool(seller.phone),
        "representative": bool(seller.representative),
        "vat_id": bool(seller.vat_id),
        "register": bool(seller.register_entry),
        "card": "card" in methods,
        "cash": shop.accepts_pay_on_delivery,
        "pickup": shop.offers_pickup,
        "free_shipping": shop.free_shipping_over is not None and bool(shop.shipping_fee),
        "abroad": len(shop.ships_to) > 1,
        "days": bool(texts["days"]),
        "small_business": shop.small_business,
        "pays_return": seller.pays_return_shipping,
    }
    return texts, flags


def template(kind):
    path = TEMPLATES / language() / f"{kind}.txt"
    if not path.exists():
        path = TEMPLATES / "en" / f"{kind}.txt"
    return path.read_text(encoding="utf-8")


def fill(text, texts, flags):
    paragraphs = []
    for paragraph in re.split(r"\n\s*\n", text.strip()):
        heading, body = re.match(r"(## [^\n]*\n?)?(.*)", paragraph, re.DOTALL).groups(default="")
        if condition := re.match(r"\[(!?)(\w+)\]\s*", body):
            body = "" if flags[condition[2]] == bool(condition[1]) else body[condition.end() :]
        if paragraph := (heading + body).strip():
            paragraphs.append(paragraph.format_map(texts))
    return "\n\n".join(paragraphs)


def draft(shop, kind):
    return fill(template(kind), *values(shop))


def page(shop, kind):
    """The text in the current language: the owner's own, or a fresh draft."""
    own = LegalPage.objects.filter(shop=shop, kind=kind, language=language()).first()
    return {
        "kind": kind,
        "title": titles()[kind],
        "text": own.text if own else draft(shop, kind),
        "edited": bool(own),
        "updated_at": own.updated_at if own else None,
    }


def withdrawal_text(shop, lang):
    """The withdrawal information that has to reach the customer with the order."""
    with translation.override(lang):
        found = page(shop, Kind.WITHDRAWAL.value)
        return f"{found['title']}\n\n{found['text']}".replace("## ", "")


def checkout_info(shop):
    pages = titles()
    linked = [Kind.TERMS, Kind.WITHDRAWAL, Kind.PRIVACY, Kind.DELIVERY, Kind.IMPRINT]
    return {
        "links": [{"kind": kind.value, "title": pages[kind.value]} for kind in linked],
        "consent": _(
            "By ordering you accept our terms and conditions. Please read our privacy policy "
            "and your right of withdrawal."
        ),
        "button": _("Order with obligation to pay"),
        "withdraw_url": withdraw_url(shop),
    }
