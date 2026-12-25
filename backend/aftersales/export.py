"""A month of invoices and credit notes for the tax adviser: one CSV and the PDFs."""

import csv
import io
import zipfile
from decimal import Decimal

from store.product_list import safe_cell

from .dates import local_day, month_range
from .documents import pdf_of
from .models import Document

HEADER = [
    "number", "type", "date", "order", "invoice", "customer", "country", "vat_rate", "net", "vat",
    "gross", "currency", "payment",
]  # fmt: skip


def rows(document):
    """One row for each VAT rate. Credit notes count against sales."""
    content, sign = document.content, 1 if document.kind == Document.Kind.INVOICE else -1
    for line in content["tax_lines"]:
        yield [
            document.number, document.kind, local_day(document.issued_at).isoformat(),
            content["order_number"], content.get("invoice_number", ""),
            content["customer"]["full_name"], content["customer"]["country"], line["rate"],
            *(sign * Decimal(line[name]) for name in ["net", "tax", "gross"]),
            content["currency"], document.order.payment_method,
        ]  # fmt: skip


def zipped(shop, year, month):
    start, end = month_range(year, month)
    documents = shop.documents.filter(issued_at__gte=start, issued_at__lt=end).select_related("order")
    table = io.StringIO()
    writer = csv.writer(table)
    writer.writerow(HEADER)
    file = io.BytesIO()
    with zipfile.ZipFile(file, "w", zipfile.ZIP_DEFLATED) as archive:
        for document in documents:
            for row in rows(document):
                writer.writerow([safe_cell(c) if isinstance(c, str) else c for c in row])
            archive.writestr(f"{document.number}.pdf", pdf_of(document))
        archive.writestr("documents.csv", "\ufeff" + table.getvalue())
    return file.getvalue()
