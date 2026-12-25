"""Draws an invoice or credit note from what was saved with it."""

import io
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from xml.sax.saxutils import escape

from babel.dates import format_date
from babel.numbers import format_decimal
from django.utils import translation
from django.utils.translation import gettext as _
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table

from store.formats import country_text, language, money_text

from .dates import local_day
from .models import Document

FONTS = Path(__file__).parent / "fonts"
# PDF's built-in fonts can't write names such as Łukasz or Αθήνα.
pdfmetrics.registerFont(TTFont("Text", FONTS / "DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("Bold", FONTS / "DejaVuSans-Bold.ttf"))

INK, GREY, RULE = colors.HexColor("#1c1c1c"), colors.HexColor("#666666"), colors.HexColor("#cccccc")
TEXT = ParagraphStyle("text", fontName="Text", fontSize=8.5, leading=12.5, textColor=INK)
RIGHT = ParagraphStyle("right", TEXT, alignment=TA_RIGHT)
SMALL = ParagraphStyle("small", TEXT, fontSize=7, leading=10, textColor=GREY)
STRONG = ParagraphStyle("strong", TEXT, fontName="Bold")
STRONG_RIGHT = ParagraphStyle("strong right", STRONG, alignment=TA_RIGHT)
TITLE = ParagraphStyle("title", TEXT, fontName="Bold", fontSize=17, leading=22, spaceAfter=3 * mm)
WIDTH = A4[0] - 40 * mm


def write(*lines, style=TEXT):
    return Paragraph("<br/>".join(escape(str(line)) for line in lines if line), style)


def day(iso):
    return format_date(local_day(datetime.fromisoformat(iso)), "long", locale=language())


def percent(rate):
    return format_decimal(Decimal(rate).normalize(), locale=language()) + " %"


def draw(document):
    with translation.override(document.language):
        return Drawing(document).build()


class Drawing:
    def __init__(self, document):
        self.document, self.content = document, document.content
        self.is_invoice = document.kind == Document.Kind.INVOICE
        self.seller = self.content["seller"]

    def money(self, amount):
        return money_text(Decimal(amount), self.content["currency"])

    def build(self):
        file = io.BytesIO()
        template = SimpleDocTemplate(
            file, pagesize=A4, title=f"{self.title()} {self.document.number}",
            author=self.seller["legal_name"], leftMargin=20 * mm, rightMargin=20 * mm,
            topMargin=18 * mm, bottomMargin=32 * mm,
        )  # fmt: skip
        parts = [*self.head(), *(self.lines() if self.is_invoice else self.correction())]
        parts += [Spacer(0, 5 * mm), *self.vat(), *self.notes()]
        template.build(parts, onFirstPage=self.foot, onLaterPages=self.foot)
        return file.getvalue()

    def title(self):
        return _("Invoice") if self.is_invoice else _("Credit note")

    def head(self):
        seller, customer = self.seller, self.content["customer"]
        sender = ", ".join(
            [seller["legal_name"], seller["address"], f"{seller['postal_code']} {seller['city']}"]
        )
        town = f"{customer['postal_code']} {customer['city']}".strip()
        abroad = customer["country"] and customer["country"] != seller["country"]
        facts = [
            (_("Number"), self.document.number),
            (_("Date"), day(self.document.issued_at.isoformat())),
            (_("Order"), self.content["order_number"]),
            (_("Ordered on"), day(self.content["ordered_at"])),
            (_("Delivery date"), day(self.content["delivered_at"])),
        ]
        if not self.is_invoice:
            facts.append((_("For invoice"), self.content["invoice_number"]))
            facts.append((_("Invoice date"), day(self.content["invoice_issued_at"])))
        address = [
            write(sender, style=SMALL),
            Spacer(0, 2 * mm),
            write(
                customer["full_name"],
                customer["address"],
                town,
                abroad and country_text(customer["country"]),
            ),
        ]
        facts = Table(
            [[write(name, style=SMALL), write(value)] for name, value in facts],
            colWidths=[28 * mm, 47 * mm],
            style=[("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 1)],
        )
        return [
            Table(
                [[address, facts]],
                colWidths=[WIDTH - 75 * mm, 75 * mm],
                style=[("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (0, 0), 0)],
            ),
            Spacer(0, 12 * mm),
            write(self.title(), style=TITLE),
        ]

    def table(self, rows, widths, last_is_total=False):
        style = [
            ("LINEBELOW", (0, 0), (-1, 0), 0.8, INK),
            ("LINEBELOW", (0, 1), (-1, -1), 0.3, RULE),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (0, -1), 0),
            ("RIGHTPADDING", (-1, 0), (-1, -1), 0),
        ]
        if last_is_total:
            style.append(("LINEABOVE", (0, -1), (-1, -1), 0.8, INK))
        return Table(rows, colWidths=widths, style=style, repeatRows=1)

    def lines(self):
        content = self.content
        with_vat = not content["small_business"]
        rows = [
            [
                write(_("Item"), style=STRONG),
                write(_("Quantity"), style=STRONG_RIGHT),
                write(_("VAT") if with_vat else "", style=STRONG_RIGHT),
                write(_("Unit price"), style=STRONG_RIGHT),
                write(_("Amount"), style=STRONG_RIGHT),
            ]
        ]
        for line in content["lines"]:
            rows.append(
                [
                    write(line["name"]),
                    write(line["quantity"], style=RIGHT),
                    write(percent(line["rate"]) if with_vat else "", style=RIGHT),
                    write(self.money(line["price"]), style=RIGHT),
                    write(self.money(line["subtotal"]), style=RIGHT),
                ]
            )
        yield self.table(rows, [WIDTH - 98 * mm, 20 * mm, 18 * mm, 30 * mm, 30 * mm])
        yield Spacer(0, 3 * mm)
        sums = [(_("Subtotal"), content["subtotal"])]
        if Decimal(content["discount"]):
            sums.append((_("Discount"), -Decimal(content["discount"])))
        if Decimal(content["shipping"]):
            sums.append((_("Shipping"), content["shipping"]))
        if not content["tax_included"] and with_vat:
            sums.append((_("VAT"), sum(Decimal(line["tax"]) for line in content["tax_lines"])))
        rows = [[write(n, style=RIGHT), write(self.money(a), style=RIGHT)] for n, a in sums]
        rows.append(
            [
                write(_("Total"), style=STRONG_RIGHT),
                write(self.money(self.document.total), style=STRONG_RIGHT),
            ]
        )
        yield Table(
            rows,
            colWidths=[50 * mm, 32 * mm],
            hAlign="RIGHT",
            style=[
                ("LINEABOVE", (0, -1), (-1, -1), 0.8, INK),
                ("RIGHTPADDING", (-1, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -2), 0),
            ],
        )

    def correction(self):
        content = self.content
        yield write(
            _("This corrects invoice %(number)s of %(date)s. The amounts below are deducted from it.")
            % {"number": content["invoice_number"], "date": day(content["invoice_issued_at"])}
        )
        yield Spacer(0, 4 * mm)
        if content["returned"]:
            yield write(_("Returned"), style=STRONG)
            yield write(*(f"{line['quantity']} × {line['name']}" for line in content["returned"]))
            yield Spacer(0, 3 * mm)
        if content["reason"]:
            yield write(content["reason"])
            yield Spacer(0, 3 * mm)
        yield Table(
            [
                [
                    write(_("Credited amount"), style=STRONG),
                    write(self.money(-self.document.total), style=STRONG_RIGHT),
                ]
            ],
            colWidths=[WIDTH - 40 * mm, 40 * mm],
            style=[
                ("LINEABOVE", (0, 0), (-1, 0), 0.8, INK),
                ("LEFTPADDING", (0, 0), (0, -1), 0),
                ("RIGHTPADDING", (-1, 0), (-1, -1), 0),
            ],
        )

    def vat(self):
        if self.content["small_business"]:
            return []
        sign = 1 if self.is_invoice else -1
        names = [_("VAT rate"), _("Net"), _("VAT"), _("Gross")]
        rows = [[write(name, style=STRONG_RIGHT if i else STRONG) for i, name in enumerate(names)]]
        for line in self.content["tax_lines"]:
            amounts = [self.money(sign * Decimal(line[name])) for name in ["net", "tax", "gross"]]
            rows.append([write(percent(line["rate"])), *(write(a, style=RIGHT) for a in amounts)])
        return [self.table(rows, [WIDTH - 96 * mm, 32 * mm, 32 * mm, 32 * mm])]

    def notes(self):
        notes = [self.content["note"]]
        if self.is_invoice:
            paid = self.content["payment_method"] == "card"
            notes.append(_("Paid by card.") if paid else _("Payment on delivery or at pickup."))
        return [Spacer(0, 5 * mm), write(*notes)]

    def foot(self, canvas, _template):
        seller = self.seller
        columns = [
            [
                seller["legal_name"],
                seller["address"],
                f"{seller['postal_code']} {seller['city']}",
                country_text(seller["country"]),
            ],
            [seller["email"], seller["phone"], seller["representative"]],
            [
                seller["vat_id"] and _("VAT ID: %(number)s") % {"number": seller["vat_id"]},
                seller["tax_number"]
                and _("Tax number: %(number)s") % {"number": seller["tax_number"]},
                seller["register_entry"],
                _("Page %(number)s") % {"number": canvas.getPageNumber()},
            ],
        ]
        table = Table(
            [[write(*column, style=SMALL) for column in columns]],
            colWidths=[WIDTH / 3] * 3,
            style=[
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEABOVE", (0, 0), (-1, 0), 0.3, RULE),
                ("LEFTPADDING", (0, 0), (0, -1), 0),
            ],
        )
        _width, height = table.wrapOn(canvas, WIDTH, 30 * mm)
        table.drawOn(canvas, 20 * mm, 26 * mm - height)
