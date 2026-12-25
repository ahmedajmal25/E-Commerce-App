from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from store.models import Order, OrderItem, Shop
from store.pricing import CENT
from store.shipping import validate_country


class Seller(models.Model):
    """Who is behind a shop, for invoices and the imprint."""

    shop = models.OneToOneField(Shop, models.CASCADE, related_name="seller")
    legal_name = models.CharField(max_length=150, blank=True)
    representative = models.CharField(max_length=150, blank=True)
    address = models.CharField(max_length=250, blank=True)
    postal_code = models.CharField(max_length=20, blank=True)
    city = models.CharField(max_length=100, blank=True)
    country = models.CharField(max_length=2, blank=True, validators=[validate_country])
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    vat_id = models.CharField(max_length=20, blank=True)
    tax_number = models.CharField(max_length=30, blank=True)
    register_entry = models.CharField(max_length=150, blank=True)
    return_address = models.CharField(max_length=300, blank=True)
    pays_return_shipping = models.BooleanField(default=False)


class NumberSeries(models.Model):
    """The last number used. Locked while a document is made, so numbers have no gaps."""

    shop = models.ForeignKey(Shop, models.CASCADE, related_name="+")
    kind = models.CharField(max_length=11)
    last = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["shop", "kind"], name="one_series_per_kind")]


class Refund(models.Model):
    """Money given back for an order, however it was done."""

    class Method(models.TextChoices):
        CARD = "card", _("To the card")
        BY_HAND = "by_hand", _("Paid back by the shop")
        NOT_PAID = "not_paid", _("Nothing was paid yet")

    order = models.ForeignKey(Order, models.PROTECT, related_name="refunds")
    return_request = models.ForeignKey(
        "ReturnRequest", models.PROTECT, null=True, blank=True, related_name="refunds"
    )
    amount = models.DecimalField(
        max_digits=12, decimal_places=2, validators=[MinValueValidator(CENT)]
    )
    method = models.CharField(max_length=8, choices=Method)
    reason = models.CharField(max_length=200, blank=True)
    # The part of the amount for each VAT rate, like Order.tax_lines.
    tax_lines = models.JSONField(default=list)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["pk"]


class RefundTally(models.Model):
    """What Stripe has told us about an order's refunds."""

    order = models.OneToOneField(Order, models.CASCADE, related_name="refund_tally")
    seen_at_stripe = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    # Stripe repeats its answer to a request it has refused, so a new try needs a new key.
    refused = models.PositiveIntegerField(default=0)


class Document(models.Model):
    """An invoice or a credit note. Never changed once it has a number."""

    class Kind(models.TextChoices):
        INVOICE = "invoice", _("Invoice")
        CREDIT_NOTE = "credit_note", _("Credit note")

    shop = models.ForeignKey(Shop, models.PROTECT, related_name="documents")
    order = models.ForeignKey(Order, models.PROTECT, related_name="documents")
    kind = models.CharField(max_length=11, choices=Kind)
    number = models.CharField(max_length=20)
    invoice = models.ForeignKey(
        "self", models.PROTECT, null=True, blank=True, related_name="credit_notes"
    )
    refund = models.OneToOneField(Refund, models.PROTECT, null=True, blank=True)
    issued_at = models.DateTimeField()
    language = models.CharField(max_length=2, choices=settings.LANGUAGES)
    total = models.DecimalField(max_digits=12, decimal_places=2)
    content = models.JSONField()  # Everything that is printed on it.
    pdf = models.BinaryField(null=True)

    class Meta:
        ordering = ["issued_at", "pk"]
        constraints = [
            models.UniqueConstraint(fields=["shop", "kind", "number"], name="unique_document_number"),
            models.UniqueConstraint(
                fields=["order"], condition=Q(kind="invoice"), name="one_invoice_per_order"
            ),
        ]

    def __str__(self):
        return self.number

    def save(self, *args, **kwargs):
        if self.pk:
            raise TypeError("Documents can't be changed. Issue a credit note instead.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise TypeError("Documents can't be deleted.")


class OutstandingInvoice(models.Model):
    """An order that was sent before the shop entered what an invoice must show."""

    order = models.OneToOneField(Order, models.CASCADE, related_name="outstanding_invoice")


class ReturnRequest(models.Model):
    class Status(models.TextChoices):
        REQUESTED = "requested", _("Waiting for the shop's answer")
        ACCEPTED = "accepted", _("Accepted")
        DECLINED = "declined", _("Declined")
        RECEIVED = "received", _("Items received")
        REFUNDED = "refunded", _("Refunded")

    class Reason(models.TextChoices):
        CHANGED_MIND = "changed_mind", _("I changed my mind")
        WRONG_SIZE = "wrong_size", _("It doesn't fit")
        NOT_AS_DESCRIBED = "not_as_described", _("It's not as described")
        DAMAGED = "damaged", _("It arrived damaged or doesn't work")
        WRONG_ITEM = "wrong_item", _("I received the wrong item")
        OTHER = "other", _("Another reason")

    class Exemption(models.TextChoices):
        """Goods without a right of withdrawal: Article 16 of Directive 2011/83/EU."""

        CUSTOM_MADE = "custom_made", _("Made to the customer's own specifications")
        PERISHABLE = "perishable", _("Goes off quickly")
        HYGIENE = "hygiene", _("Sealed for health or hygiene reasons, and opened")
        MIXED = "mixed", _("Can't be separated from other goods any more")
        MEDIA = "media", _("Sealed music, films or software, and opened")
        PRESS = "press", _("Newspapers or magazines")

    order = models.ForeignKey(Order, models.PROTECT, related_name="returns")
    status = models.CharField(max_length=9, choices=Status, default=Status.REQUESTED)
    # The customer used their right of withdrawal, so the shop doesn't have to agree.
    is_withdrawal = models.BooleanField(default=False)
    reason = models.CharField(max_length=16, choices=Reason, blank=True)
    comment = models.TextField(max_length=1000, blank=True)
    name = models.CharField(max_length=150)
    email = models.EmailField()  # Where the customer wants the confirmation.
    language = models.CharField(max_length=2, choices=settings.LANGUAGES, default="en")
    message = models.TextField("the shop's answer", max_length=1000, blank=True)
    exemption = models.CharField(max_length=11, choices=Exemption, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    received_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-pk"]


class ReturnItem(models.Model):
    return_request = models.ForeignKey(ReturnRequest, models.CASCADE, related_name="items")
    order_item = models.ForeignKey(OrderItem, models.PROTECT, related_name="returned")
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    restocked = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["pk"]


class LegalPage(models.Model):
    """A text the owner has changed. Until then, it's written from the shop's settings."""

    class Kind(models.TextChoices):
        IMPRINT = "imprint", _("Legal notice")
        TERMS = "terms", _("Terms and conditions")
        PRIVACY = "privacy", _("Privacy policy")
        WITHDRAWAL = "withdrawal", _("Right of withdrawal")
        DELIVERY = "delivery", _("Delivery and payment")

    shop = models.ForeignKey(Shop, models.CASCADE, related_name="legal_pages")
    kind = models.CharField(max_length=10, choices=Kind)
    language = models.CharField(max_length=2, choices=settings.LANGUAGES)
    text = models.TextField(max_length=50_000)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["shop", "kind", "language"], name="one_legal_text")
        ]
