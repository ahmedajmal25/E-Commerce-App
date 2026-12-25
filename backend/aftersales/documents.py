"""Invoices and credit notes: numbered without gaps, and never changed."""

import logging

from django.db import transaction
from django.utils import timezone, translation
from django.utils.translation import gettext as _

from store.emails import quietly
from store.models import Order

from . import emails, pdf
from .models import Document, NumberSeries, OutstandingInvoice
from .seller import can_invoice, seller_of

logger = logging.getLogger(__name__)

Kind = Document.Kind
PREFIXES = {Kind.INVOICE: "INV", Kind.CREDIT_NOTE: "CN"}
SELLER_FIELDS = [
    "legal_name", "representative", "address", "postal_code", "city", "country", "email", "phone",
    "vat_id", "tax_number", "register_entry",
]  # fmt: skip


def next_number(shop, kind):
    """The number is only used up if the transaction it's in succeeds. Until then,
    others have to wait for it."""
    NumberSeries.objects.get_or_create(shop=shop, kind=kind)
    series = NumberSeries.objects.select_for_update().get(shop=shop, kind=kind)
    series.last += 1
    series.save(update_fields=["last"])
    return f"{PREFIXES[kind]}-{series.last:05d}"


def exemption_note(country):
    """Why there's no VAT. An invoice without it has to say so."""
    if country == "FR":
        return "TVA non applicable, article 293 B du CGI"
    if country == "DE":
        return _("Exempt from VAT as a small business (§ 19 UStG).")
    return _("Exempt from VAT as a small business (Article 284 of Directive 2006/112/EC).")


def issue(order, kind, total, content, **links):
    seller = seller_of(order.shop)
    with translation.override(order.language):
        note = exemption_note(seller.country) if order.small_business else ""
    number = next_number(order.shop, kind)
    document = Document.objects.create(
        shop=order.shop,
        order=order,
        kind=kind,
        number=number,
        issued_at=timezone.now(),  # After waiting for the number, so dates follow it.
        language=order.language,
        total=total,
        content={
            "seller": {name: getattr(seller, name) for name in SELLER_FIELDS},
            "customer": {
                name: getattr(order, name)
                for name in ["full_name", "address", "postal_code", "city", "country", "email"]
            },
            "order_number": order.number,
            "ordered_at": order.created_at.isoformat(),
            # Sales handed over at the counter were never shipped.
            "delivered_at": (order.shipped_at or order.delivered_at).isoformat(),
            "currency": order.currency,
            "small_business": order.small_business,
            "note": note,
            **content,
        },
        **links,
    )
    transaction.on_commit(lambda: pdf_quietly(document))
    return document


def invoice(order):
    """Make the invoice for an order that is being sent. The caller has locked it.
    If the shop's details are incomplete, it follows once they aren't."""
    if existing := order.documents.filter(kind=Kind.INVOICE).first():
        return existing
    if not can_invoice(seller_of(order.shop)):
        OutstandingInvoice.objects.get_or_create(order=order)
        return None
    document = issue(
        order,
        Kind.INVOICE,
        order.total,
        {
            "lines": [
                {
                    "name": item.name,
                    "quantity": item.quantity,
                    "price": str(item.price),
                    "subtotal": str(item.subtotal),
                    "rate": str(item.tax_rate),
                }
                for item in order.items.all()
            ],
            "subtotal": str(order.subtotal),
            "discount": str(order.discount),
            "shipping": str(order.shipping),
            "tax_included": order.tax_included,
            "tax_lines": order.tax_lines,
            "payment_method": order.payment_method,
        },
    )
    OutstandingInvoice.objects.filter(order=order).delete()
    for refund in order.refunds.filter(document=None):
        credit_note(refund)  # Refunded in part before it was sent.
    return document


def credit_note(refund):
    """Corrects the invoice by a refund. Without an invoice there's nothing to correct."""
    order = refund.order
    corrected = order.documents.filter(kind=Kind.INVOICE).first()
    if corrected is None:
        return None
    request = refund.return_request
    return issue(
        order,
        Kind.CREDIT_NOTE,
        refund.amount,
        {
            "invoice_number": corrected.number,
            "invoice_issued_at": corrected.issued_at.isoformat(),
            "returned": [
                {"name": item.order_item.name, "quantity": item.quantity}
                for item in (request.items.select_related("order_item") if request else [])
            ],
            "reason": refund.reason,
            "tax_lines": refund.tax_lines,
        },
        invoice=corrected,
        refund=refund,
    )


def issue_outstanding(shop):
    """After the owner has completed their details. Returns how many were made."""
    if not can_invoice(seller_of(shop)):
        return 0
    waiting = Order.objects.filter(shop=shop, outstanding_invoice__isnull=False)
    count = 0
    for pk in list(waiting.order_by("shipped_at", "pk").values_list("pk", flat=True)):
        with transaction.atomic():
            order = Order.objects.select_for_update().get(pk=pk)
            if not OutstandingInvoice.objects.filter(order=order).exists():
                continue  # Done by a second click.
            document = invoice(order)
            transaction.on_commit(lambda d=document: quietly(emails.send_invoice, d))
            count += 1
    return count


def pdf_of(document):
    """Drawn once and kept, so a later change to the layout leaves it as it was."""
    if not document.pdf:
        drawn = pdf.draw(document)
        Document.objects.filter(pk=document.pk, pdf=None).update(pdf=drawn)
        document.refresh_from_db(fields=["pdf"])
    return bytes(document.pdf)


def pdf_quietly(document):
    """It is tried again whenever someone opens the document."""
    try:
        return pdf_of(document)
    except Exception:
        logger.exception("Could not draw %s of shop %s", document.number, document.shop_id)
        return None


def attachment(document):
    data = document and pdf_quietly(document)
    return [(f"{document.number}.pdf", data, "application/pdf")] if data else []
