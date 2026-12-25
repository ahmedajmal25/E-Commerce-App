"""Seller details, and what's still missing before a shop is ready to sell."""

from django.utils.translation import gettext as _

from .models import Seller

EU = {
    "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE", "IT",
    "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
}  # fmt: skip

# An invoice without these isn't valid.
FOR_INVOICES = ["legal_name", "address", "postal_code", "city", "tax_id"]


def labels():
    return {
        "legal_name": _("Your full legal name"),
        "address": _("Street and number"),
        "postal_code": _("Postal code"),
        "city": _("Town"),
        "tax_id": _("VAT ID or tax number"),
        "email": _("Email address"),
        "phone": _("Phone number"),
    }


def seller_of(shop):
    """The shop's details, filled in from its settings where the owner left them out."""
    seller = Seller.objects.filter(shop=shop).first() or Seller(shop=shop)
    seller.country = seller.country or shop.country
    seller.email = seller.email or shop.contact_email
    return seller


def missing_details(seller):
    def is_there(name):
        return seller.vat_id or seller.tax_number if name == "tax_id" else getattr(seller, name)

    return [name for name in labels() if not is_there(name)]


def can_invoice(seller):
    return not set(FOR_INVOICES) & set(missing_details(seller))


def seller_warnings(shop):
    """What an owner should fix before opening. None of it stops them."""
    names = labels()
    found = [
        {"code": f"missing_{name}", "message": _("Missing: %(detail)s") % {"detail": names[name]}}
        for name in missing_details(seller_of(shop))
    ]
    if shop.country in EU and not shop.small_business:
        if not shop.tax_rate:
            message = _("Enter your VAT rate, or say that you're a small business without VAT.")
            found.append({"code": "no_vat_rate", "message": message})
        elif not shop.prices_include_tax:
            message = _("Prices for consumers in the EU have to include VAT. Yours don't yet.")
            found.append({"code": "prices_without_vat", "message": message})
    return found


def sells_in_eu(shop):
    """Then the EU notice on the legal guarantee has to be shown."""
    return bool(EU & set(shop.ships_to))
