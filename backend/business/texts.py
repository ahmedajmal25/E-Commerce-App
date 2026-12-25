"""Labels the store app shows for this app's features. They live here so that their
translations do too. Nothing in this file may import a model."""

from django.utils.translation import gettext_lazy as _

CASH = _("Cash")
CARD_TERMINAL = _("Card terminal")
PAY_LATER = _("Pays later")
BANK_TRANSFER = _("Bank transfer")
NOT_PAID_YET = _("Confirmed, not paid yet")
WILL_PAY_LATER = _("Thank you! You pay later, as agreed.")
OWNER_ONLY_CLOSING = _("Only the owner can close the shop.")
OWNER_ONLY_PAYMENTS = _("Only the owner can change how customers pay.")
