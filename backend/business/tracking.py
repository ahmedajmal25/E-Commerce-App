"""Reading the file a carrier gives back after a day's labels were made."""

import re
from collections import Counter

from django.utils.text import slugify
from django.utils.translation import gettext as _, gettext_lazy

from store.models import Order
from store.product_list import Field, guess_columns, split_header
from store.shipping import CARRIERS, OTHER
from store.tables import BadFile, read_tables

ORDER_NUMBER = re.compile(r"SM-?\d{6}-?[0-9A-F]{8}", re.IGNORECASE)
SHORTENED = re.compile(r"\d([.,]\d+)?E\+?\d+", re.IGNORECASE)

FIELDS = [
    Field("tracking_number", gettext_lazy("Tracking number"), (
        "tracking number", "tracking no", "tracking id", "tracking code", "tracking", "sendungsnummer",
        "sendungsnr", "paketnummer", "paketscheinnummer", "identcode", "trackingnummer",
        "sendungsverfolgungsnummer", "shipment number", "parcel number", "consignment number",
        "numero de suivi", "n de suivi", "numero de colis", "numero de seguimiento",
        "numero de envio", "localizador", "codigo de envio", "barcode",
    ), required=True),
    Field("number", gettext_lazy("Order number"), (
        "order number", "order no", "order id", "order", "reference", "customer reference",
        "referenz", "referenznummer", "kundenreferenz", "sendungsreferenz", "bestellnummer",
        "auftragsnummer", "reference client", "numero de commande", "commande", "referencia",
        "numero de pedido", "pedido", "number",
    ), required=True),
    Field("carrier", gettext_lazy("Carrier"), (
        "carrier", "courier", "shipping provider", "versanddienstleister", "versender",
        "transporteur", "transportista", "service",
    )),
]  # fmt: skip


def find_order_number(text):
    """Carriers print our number among other things, or drop its hyphens."""
    if match := ORDER_NUMBER.search(text):
        bare = match[0].upper().replace("-", "")
        return f"SM-{bare[2:8]}-{bare[8:]}"
    return ""


def read_columns(data, mapping=None):
    """(headers, rows, {field: column index})"""
    tables = [split_header(rows, FIELDS) for rows in read_tables(data)]
    headers, rows, _score = max(tables, key=lambda table: (table[2], len(table[1])))
    if not rows:
        raise BadFile(_("The file has no parcels in it."))
    width = max(len(headers), *(len(cells) for _line, cells in rows))
    headers = [*headers, *[""] * (width - len(headers))]
    samples = [[cells[i] for _line, cells in rows if i < len(cells)] for i in range(width)]
    found = guess_columns(headers, samples, FIELDS)
    # Our own numbers can't be mistaken, whatever the column is called.
    hits = Counter(i for i in range(width) for text in samples[i] if find_order_number(text))
    if hits:
        number = hits.most_common(1)[0][0]
        found = {name: index for name, index in found.items() if index != number}
        found["number"] = number
    return headers, rows, found | (mapping or {})


def find_carrier(text):
    """The carrier's code for "DHL Paket", or "" if we don't know it."""
    words = f"-{slugify(text)}-"
    known = sorted(CARRIERS, key=len, reverse=True)  # "dhl_express" before "dhl".
    return next((code for code in known if f"-{code.replace('_', '-')}-" in words), "")


def match_parcels(shop, data, carrier="", mapping=None):
    """What the file says about this shop's orders. Nothing is changed yet."""
    headers, rows, found = read_columns(data, mapping)

    def cell(cells, name):
        index = found.get(name)
        return cells[index] if index is not None and index < len(cells) else ""

    ready, problems, seen = [], [], {}
    if found.get("number") is not None and found.get("tracking_number") is not None:
        numbers = {find_order_number(cell(cells, "number")) for _line, cells in rows}
        orders = {o.number: o for o in shop.orders.filter(number__in=numbers)}
        for line, cells in rows:
            number = find_order_number(cell(cells, "number"))
            tracking = "".join(cell(cells, "tracking_number").split())
            order = orders.get(number)
            if problem := find_problem(number, tracking, order, seen):
                shown = number or cell(cells, "number")[:80]
                problems.append({"line": line, "number": shown, "problem": problem})
                continue
            seen[number] = line
            named = cell(cells, "carrier")
            ready.append(
                {
                    "line": line,
                    "number": number,
                    "full_name": order.full_name,
                    "carrier": find_carrier(named) or carrier or (OTHER if named else ""),
                    "tracking_number": tracking,
                }
            )
    return {
        "columns": [
            {"index": i, "header": header or _("Column %(number)s") % {"number": i + 1}}
            for i, header in enumerate(headers)
        ],
        "fields": [
            {
                "name": field.name,
                "label": field.label,
                "required": field.required,
                "column": found.get(field.name),
            }
            for field in FIELDS
        ],
        "ready": ready,
        "problems": problems,
    }


def find_problem(number, tracking, order, seen):
    if not number:
        return _("There is no order number on this line.")
    if order is None:
        return _("You have no order with this number.")
    if number in seen:
        return _("This order is already on line %(line)s.") % {"line": seen[number]}
    if order.status not in {Order.Status.PAID, Order.Status.CONFIRMED}:
        return _("This order doesn't need to be shipped: %(status)s.") % {"status": order.status_label}
    if not tracking:
        return _("The tracking number is empty.")
    if SHORTENED.fullmatch(tracking):
        return _("Excel shortened this tracking number. Use the carrier's original file.")
    if len(tracking) > 100:
        return _("This tracking number is too long.")
    return ""
