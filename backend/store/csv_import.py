"""Reading products from a CSV file.

`read_products` checks a file without saving anything, so the result can be shown
as a preview. `save_products` then writes the rows that passed.
"""

import csv
import io
import re
from dataclasses import dataclass, field
from decimal import Decimal, InvalidOperation

from django.core.exceptions import ValidationError
from django.db import transaction

from .models import Category, Product, validate_image_url

REQUIRED = ["sku", "name", "category", "price"]
MAX_BYTES = 2 * 1024 * 1024
MAX_ROWS = 5000
MAX_STOCK = 2_147_483_647
YES, NO = {"yes", "true", "1", "y"}, {"no", "false", "0", "n"}


class BadFile(Exception):
    """The file as a whole can't be read."""


@dataclass
class Row:
    line: int
    sku: str
    name: str
    values: dict = field(default_factory=dict)
    errors: list = field(default_factory=list)
    is_new: bool = True


def decode(data):
    if len(data) > MAX_BYTES:
        raise BadFile("The file is larger than 2 MB. Split it into smaller files.")
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise BadFile('The file isn\'t UTF-8. In Excel, save it as "CSV UTF-8".')


def parse_price(text, name="price"):
    # "12,50" is how a price looks in files from German or French Excel.
    text = re.sub(r"^(\d+),(\d{1,2})$", r"\1.\2", text)
    if not re.fullmatch(r"\d{1,8}(\.\d{1,2})?", text):
        raise ValueError(f'{name} "{text}" should be a plain number like 19.99')
    try:
        price = Decimal(text)
    except InvalidOperation:
        raise ValueError(f'{name} "{text}" is not a number')
    if price <= 0:
        raise ValueError(f"{name} must be more than 0")
    return price


def read_products(shop, text):
    if "\x00" in text:
        raise BadFile("This doesn't look like a CSV file.")
    header = text.split("\n", 1)[0]
    delimiter = max(",;\t", key=header.count)
    reader = csv.DictReader(io.StringIO(text, newline=""), delimiter=delimiter)
    try:
        columns = [(name or "").strip().lower() for name in reader.fieldnames or []]
        missing = [name for name in REQUIRED if name not in columns]
        if missing:
            raise BadFile(f"Missing column(s): {', '.join(missing)}.")
        if len(set(columns)) != len(columns):
            raise BadFile("Two columns have the same name.")
        reader.fieldnames = columns

        existing = set(shop.products.values_list("sku", flat=True))
        rows, seen = [], {}
        for raw in reader:
            if not any(v.strip() for v in raw.values() if isinstance(v, str)):
                continue
            if len(rows) >= MAX_ROWS:
                raise BadFile(f"The file has more than {MAX_ROWS} products. Split it up.")
            row = check_row(reader.line_num, raw)
            if row.sku in seen:
                row.errors.append(f"SKU is already used on line {seen[row.sku]}")
            elif row.sku:
                seen[row.sku] = row.line
            row.is_new = row.sku not in existing
            rows.append(row)
    except csv.Error as error:
        raise BadFile(f"The file couldn't be read: {error}.")
    if not rows:
        raise BadFile("The file has no products in it.")
    return rows


def check_row(line, raw):
    extra = raw.pop(None, None)
    cells = {key: (value or "").strip() for key, value in raw.items()}
    row = Row(line=line, sku=cells["sku"], name=cells["name"])
    if extra:
        row.errors.append("too many columns (does a value contain an unquoted comma?)")

    for name, limit in {"sku": 64, "name": 200, "category": 100}.items():
        if not cells[name]:
            row.errors.append(f"{name} is empty")
        elif len(cells[name]) > limit:
            row.errors.append(f"{name} is longer than {limit} characters")
        row.values[name] = cells[name]

    try:
        row.values["price"] = parse_price(cells["price"])
    except ValueError as error:
        row.errors.append(str(error))

    # Optional cells left blank keep whatever the product already has.
    if cells.get("description"):
        row.values["description"] = cells["description"]
    if before := cells.get("compare_at_price"):
        try:
            row.values["compare_at_price"] = parse_price(before, "compare_at_price")
            if row.values["compare_at_price"] <= row.values.get("price", 0):
                row.errors.append("compare_at_price should be higher than price")
        except ValueError as error:
            row.errors.append(str(error))
    for name, limit in {"group": 64, "option": 60}.items():
        if value := cells.get(name):
            row.values[name] = value
            if len(value) > limit:
                row.errors.append(f"{name} is longer than {limit} characters")
    if cells.get("group") and not cells.get("option"):
        row.errors.append("option is empty, but the product is in a group")
    if stock := cells.get("stock"):
        if re.fullmatch(r"[0-9]+", stock) and len(stock) <= 10 and int(stock) <= MAX_STOCK:
            row.values["stock"] = int(stock)
        else:
            row.errors.append(f'stock "{stock}" should be a whole number')
    if image_url := cells.get("image_url"):
        try:
            validate_image_url(image_url)
            if len(image_url) > 500:
                raise ValidationError("longer than 500 characters")
            row.values["image_url"] = image_url
        except ValidationError as error:
            row.errors.append(f"image_url: {error.message}")
    if featured := cells.get("featured", "").lower():
        if featured in YES | NO:
            row.values["is_featured"] = featured in YES
        else:
            row.errors.append('featured should be "yes" or "no"')
    return row


@transaction.atomic
def save_products(shop, rows):
    """Save the valid rows, matching existing products by SKU."""
    categories = {category.name.lower(): category for category in shop.categories.all()}
    existing = dict(
        shop.products.filter(compare_at_price__isnull=False).values_list("sku", "compare_at_price")
    )
    created = updated = 0
    for row in rows:
        if row.errors:
            continue
        values = dict(row.values)
        name = values.pop("category")
        category = categories.get(name.lower())
        if category is None:
            icon = name.lower() if name.lower() in Category.Icon.values else Category.Icon.OTHER
            category = Category.objects.create(shop=shop, name=name, icon=icon)
            categories[name.lower()] = category
        price, current = values["price"], existing.get(values["sku"])
        if current and "compare_at_price" not in values and current <= price:
            values["compare_at_price"] = None  # The old "before" price no longer makes sense.
        _, was_created = Product.objects.update_or_create(
            shop=shop, sku=values.pop("sku"), defaults={**values, "category": category}
        )
        created += was_created
        updated += not was_created
    return created, updated


# --- Export ---------------------------------------------------------------


def safe_cell(value):
    """Stop a spreadsheet from running text that customers typed as a formula."""
    text = "" if value is None else str(value)
    return f"'{text}" if text[:1] in {"=", "+", "-", "@", "\t", "\r"} else text


def export_products(shop, file):
    """The same columns as an import, so the file can be edited and uploaded again."""
    writer = csv.writer(file)
    writer.writerow(
        ["sku", "name", "category", "price", "stock", "description", "image_url", "featured",
         "compare_at_price", "group", "option"]
    )  # fmt: skip
    for p in shop.products.select_related("category").order_by("sku"):
        row = [p.sku, p.name, p.category.name, p.price, p.stock, p.description, p.image_url,
               "yes" if p.is_featured else "no", p.compare_at_price, p.group, p.option]  # fmt: skip
        writer.writerow([safe_cell(cell) for cell in row])


def export_orders(shop, file):
    writer = csv.writer(file)
    writer.writerow(
        ["number", "date", "status", "payment", "name", "email", "address", "postal_code", "city",
         "country", "items", "subtotal", "discount", "shipping", "tax", "total", "currency"]
    )  # fmt: skip
    for o in shop.orders.exclude(status="pending").prefetch_related("items"):
        items = "; ".join(f"{item.quantity} x {item.name}" for item in o.items.all())
        row = [o.number, f"{o.created_at:%Y-%m-%d}", o.status, o.payment_method, o.full_name,
               o.email, o.address, o.postal_code, o.city, o.country, items, o.subtotal, o.discount,
               o.shipping, o.tax, o.total, o.currency]  # fmt: skip
        writer.writerow([safe_cell(cell) for cell in row])
