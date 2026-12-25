"""Turning an owner's own product list into products.

People don't rename their columns for us, so we guess what each one means and let
them correct it. Nothing is saved until `save_products`:

    ProductList.read(file)  ->  .check(shop), shown as a preview  ->  save_products
"""

import csv
import hashlib
import re
from collections import Counter
from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils.text import slugify
from django.utils.translation import gettext as _, gettext_lazy

from business.stock import note_list, note_new

from .models import AUTO_SKU, Category, Product, Shop, validate_image_url
from .pricing import CENT
from .tables import MAX_ROWS, BadFile, read_tables
from .unit_price import content_text, parse_content

DEFAULT_CATEGORY = "Products"
DEFAULT_STOCK = 10
MAX_STOCK = 1_000_000
MAX_PRICE = Decimal("99999999.99")
YES = {"yes", "true", "1", "y", "x", "ja", "si", "oui", "in stock", "available", "auf lager", "sí", "en stock", "disponible"}
NO = {"no", "false", "0", "n", "nein", "non", "out of stock", "sold out", "ausverkauft", "épuisé", "agotado"}
TOTALS = {"total", "subtotal", "sub total", "grand total", "summe", "gesamt", "zwischensumme", "sous-total", "total general", "total général", "suma"}


@dataclass(frozen=True)
class Field:
    name: str
    label: str
    headers: tuple  # What people call this column, most likely first.
    required: bool = False


# In matching order: "stock code" has to become the code before "stock" sees it.
FIELDS = [
    Field("sku", gettext_lazy("Product code"), (
        "sku", "product code", "item code", "stock code", "article number", "article no",
        "item number", "item no", "part number", "part no", "product number", "product id",
        "artikelnummer", "artikelnr", "artikel nr", "art nr", "bestellnummer", "code", "ref",
        "reference", "id", "codigo", "referencia", "sku ref", "isbn", "ean", "barcode", "gtin", "upc", "nr", "no",
    )),
    Field("name", gettext_lazy("Product name"), (
        "name", "product name", "item name", "title", "product title", "product", "item",
        "article", "produktname", "artikelname", "artikelbezeichnung", "bezeichnung", "produkt",
        "artikel", "titel", "nom", "nom du produit", "designation", "libelle", "produit", "producto",
        "nombre", "nombre del producto", "articulo", "titre", "titulo", "item description",
        "product description",
    ), required=True),
    Field("compare_at_price", gettext_lazy("Price before sale"), (
        "compare at price", "old price", "original price", "was price", "was", "rrp", "msrp",
        "list price", "regular price", "uvp", "alter preis", "statt", "ancien prix", "prix barre", "precio anterior",
        "precio original",
    )),
    Field("price", gettext_lazy("Price"), (
        "price", "selling price", "sale price", "retail price", "sales price", "unit price",
        "price incl vat", "price inc vat", "price each", "verkaufspreis", "vk brutto", "vk",
        "preis", "einzelpreis", "prix ttc", "prix de vente", "prix", "precio de venta", "pvp", "precio", "prezzo", "amount",
    ), required=True),
    Field("stock", gettext_lazy("Stock"), (
        "stock", "quantity", "qty", "in stock", "stock level", "stock quantity", "on hand",
        "qty on hand", "quantity on hand", "inventory", "available", "availability", "bestand",
        "lagerbestand", "menge", "anzahl", "lager", "units", "quantite", "en stock", "existencias", "cantidad",
    )),
    Field("option", gettext_lazy("Option, such as size or color"), (
        "option", "variant", "variation", "size", "colour", "color", "variante", "farbe",
        "grosse", "groesse", "taille", "couleur", "declinaison", "talla", "tamano", "variacion",
    )),
    Field("category", gettext_lazy("Category"), (
        "category", "categories", "product category", "department", "section", "product group",
        "product type", "type", "group", "collection", "genre", "kategorie", "warengruppe",
        "produktgruppe", "rubrik", "categorie", "rayon", "famille", "categoria", "familia", "seccion",
    )),
    Field("group", gettext_lazy("Group of options"), ("group", "parent sku", "parent", "variant group")),
    Field("description", gettext_lazy("Description"), (
        "description", "long description", "details", "product details", "notes", "beschreibung",
        "langtext", "descriptif", "descripcion",
    )),
    Field("image_url", gettext_lazy("Photo link"), (
        "image url", "image", "image link", "photo", "photo url", "picture", "picture url",
        "image src", "bild", "bild url", "foto", "imagen", "lien photo",
    )),
    Field("vat", gettext_lazy("VAT rate"), (
        "vat", "vat rate", "tax rate", "tax", "mwst", "mw st", "mwst satz", "mw st satz", "ust", "u st",
        "ust satz", "steuersatz",
        "umsatzsteuer", "mehrwertsteuer", "steuer", "tva", "taux tva", "taux de tva", "iva", "tipo iva",
        "tipo de iva",
    )),
    Field("content", gettext_lazy("Content, such as 500 g"), (
        "content", "contents", "net content", "net contents", "net weight", "net quantity", "inhalt",
        "fullmenge", "nettofullmenge", "nettoinhalt", "nettogewicht", "contenu", "contenu net",
        "contenance", "poids net", "contenido", "contenido neto", "peso neto",
    )),
    Field("featured", gettext_lazy("Featured"), ("featured", "highlight")),
]  # fmt: skip
FIELD_NAMES = {item.name for item in FIELDS}
LABELS = {item.name: item.label for item in FIELDS}

# What the owner pays must never be shown to shoppers by a wrong guess.
PRIVATE = re.compile(
    r"\b(cost|costs|purchase|buy|buying|wholesale|trade|supplier|margin|markup|profit|dealer|"
    r"ek|einkauf|einkaufspreis|netto ek|handler|haendler|marge|achat|fournisseur|cout|coste|costo|compra|proveedor|"
    r"margen|mayorista|total|gesamt|value|wert)\b"
)
NOT_A_NAME = re.compile(r"\b(brand|supplier|manufacturer|vendor|category|customer|hersteller|file)\b")


def simplify(header):
    """ "Retail Price (EUR)*" -> "retail price" """
    text = re.sub(r"\(.*?\)|\[.*?\]", " ", header)
    return re.sub(r"\b(eur|usd|gbp)\b", "", slugify(text).replace("-", " ").replace("_", " ")).strip()


def guess_columns(headers, samples, fields=FIELDS):
    """{field: column index} for every column whose meaning seems clear."""
    headers = [re.sub(r"(?<=[a-z])(?=[A-Z])", " ", header) for header in headers]
    names = [simplify(header) for header in headers]
    # With what's in brackets, so "Price (cost)" isn't mistaken for the price.
    private = [bool(PRIVATE.search(slugify(header).replace("-", " "))) for header in headers]
    found = {}

    def is_free(item, index):
        name = names[index]
        if index in found.values() or not name:
            return False
        if item.name in {"price", "compare_at_price"} and private[index]:
            return False
        if item.name == "name" and NOT_A_NAME.search(name):
            return False
        if item.name == "image_url":  # File names are no use to us, only links.
            return any(text.startswith(("http://", "https://", "/")) for text in samples[index])
        if item.name == "vat":  # Not the amount of tax, or a column that says "incl."
            return bool(samples[index]) and all(is_vat(text) for text in samples[index])
        if item.name == "content":  # Not a description.
            return any(parse_content(text, headers[index]) for text in samples[index])
        # "Group" is usually a category. In our own export it comes with one.
        return item.name != "group" or {"option", "category"} <= found.keys()

    for exact in (True, False):
        for item in fields:
            for known in item.headers:
                if item.name in found:
                    break
                for index, name in enumerate(names):
                    # Short words like "no" or "id" turn up inside too many others.
                    is_match = (
                        name == known if exact else len(known) > 3 and f" {known} " in f" {name} "
                    )
                    if is_match and is_free(item, index):
                        found[item.name] = index
                        break
    if "name" not in found and "description" in found:
        found["name"] = found.pop("description")  # "Code, Description, Price" is common.
    return found


def split_header(rows, fields=FIELDS):
    """(headers, rows below them, number of columns recognised)"""
    best, position = 0, None
    for index, (_line, cells) in enumerate(rows[:25]):
        if any(number_parts(cell) for cell in cells):
            continue  # Headers have no plain numbers in them; products do.
        score = len(guess_columns(cells, [["https://"]] * len(cells), fields))
        if score > best and len([c for c in cells if c]) > 1:
            best, position = score, index
    if position is None:
        # No header we know. Use the first wide row, unless it already has a price in it.
        position = next((i for i, (_line, cells) in enumerate(rows[:25]) if sum(map(bool, cells)) > 1), 0)
        if any(re.search(r"\d", cell) for cell in rows[position][1]):
            return [], rows[position:], 0
    return rows[position][1], rows[position + 1 :], best


# --- Reading single values ------------------------------------------------


def number_parts(text):
    """The number in "EUR 1.299,00" or "19,-", or None if it isn't just a number."""
    text = re.sub(r"(?i)\b(usd|eur|gbp|us)\b|[$€£\s'’]", "", text)
    text = re.sub(r"[.,](-+|–|—)$", "", text)
    return text if re.fullmatch(r"\d+(?:[.,]\d+)*", text) else None


def find_decimal_mark(texts):
    """How this list writes decimals, judged by the prices that leave no doubt."""
    votes = Counter()
    for text in texts:
        number = number_parts(text) or ""
        marks = re.findall(r"[.,]", number)
        if not marks:
            continue
        decimals = len(re.split(r"[.,]", number)[-1])
        if len(set(marks)) == 2 or (len(marks) == 1 and decimals != 3):
            votes[marks[-1]] += 1
        elif len(marks) > 1:  # 1.299.000
            votes["," if marks[0] == "." else "."] += 1
    return votes.most_common(1)[0][0] if votes else None


def parse_price(text, mark=None):
    if not text:
        raise ValueError(_("The price is empty"))
    number = number_parts(text)
    if number is None:
        raise ValueError(_("The price “%(text)s” isn't a number") % {"text": text[:40]})
    if mark is None and re.fullmatch(r"[1-9]\d{0,2}\.\d{3}", number):
        raise ValueError(_("The price “%(text)s” could mean two amounts. Write it like 1299.00") % {"text": text})
    if re.fullmatch(r"0[.,]\d+", number):
        mark = number[1]
    mark = mark or find_decimal_mark([text]) or "."
    thousands = "," if mark == "." else "."
    # A lone "12.50" is still 12.50 in a list that otherwise uses commas.
    if number.count(thousands) == 1 and mark not in number and not re.search(r"[.,]\d{3}$", number):
        mark, thousands = thousands, mark
    if number.count(mark) > 1:
        raise ValueError(_("The price “%(text)s” isn't a number") % {"text": text[:40]})
    price = Decimal(number.replace(thousands, "").replace(mark, "."))
    if price > MAX_PRICE:
        raise ValueError(_("The price is too high"))
    price = price.quantize(CENT, ROUND_HALF_UP)
    if price <= 0:
        raise ValueError(_("The price must be more than 0"))
    return price


def parse_stock(text, default):
    word = text.lower()
    if word in NO:
        return 0
    if word in YES and not word.isdigit():
        return default
    match = re.fullmatch(r"[<>~]?\s*(-?)(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,]\d+)?\s*\+?\s*[a-zA-Z.]*", text)
    if not match:
        raise ValueError(_("The stock “%(text)s” isn't a number") % {"text": text[:40]})
    if match[1]:  # Tills go below zero when sales are entered before deliveries.
        return 0
    return min(int(re.sub(r"[.,]", "", match[2])), MAX_STOCK)


REDUCED = {"reduced", "low", "ermassigt", "reduziert", "reduit", "reducido", "reducida"}
NORMAL = {"standard", "normal", "full", "voll", "regular", "general", "plein"}


def parse_vat(text):
    """A percentage, or "reduced" or "normal" for lists that use words."""
    word = slugify(text)
    if word in REDUCED or word in NORMAL:
        return "reduced" if word in REDUCED else "normal"
    match = re.fullmatch(r"(\d{1,2}(?:[.,]\d{1,4})?)\s*(%?)", text.strip())
    if not match:
        raise ValueError(_("The VAT rate “%(text)s” isn't a percentage") % {"text": text[:40]})
    rate = Decimal(match[1].replace(",", "."))
    if 0 < rate < 1 and not match[2]:
        rate *= 100  # Excel stores 19% as 0.19.
    return rate.quantize(CENT)


def is_vat(text):
    try:
        return parse_vat(text) in {"reduced", "normal"} or parse_vat(text) <= 30
    except ValueError:
        return False


# --- The list -------------------------------------------------------------


@dataclass
class Row:
    line: int
    sku: str = ""
    name: str = ""
    values: dict = field(default_factory=dict)
    errors: list = field(default_factory=list)
    is_new: bool = True


def identity(name, option):
    return " ".join(f"{name} {option}".lower().split())


@dataclass
class ProductList:
    """An uploaded list and what its columns mean. Kept as JSON between requests."""

    filename: str
    headers: list
    rows: list
    mapping: dict
    default_stock: int = DEFAULT_STOCK

    @classmethod
    def read(cls, data, filename="", remembered=None):
        """`remembered` is the shop's {field: header} from last time."""
        tables = [split_header(rows) for rows in read_tables(data)]
        headers, rows, _score = max(tables, key=lambda table: (table[2], len(table[1]) > 0))
        if not rows:
            raise BadFile(_("The file has no products in it."))
        width = max(len(headers), *(len(cells) for _line, cells in rows))
        headers = [*headers, *[""] * (width - len(headers))]
        this = cls(filename[:200], headers, rows, {})
        this.mapping = guess_columns(headers, [this.samples(i) for i in range(width)])
        for name, header in (remembered or {}).items():
            if name in FIELD_NAMES and header is None:
                this.mapping.pop(name, None)
            elif name in FIELD_NAMES and headers.count(header) == 1:
                index = headers.index(header)
                this.mapping = {k: v for k, v in this.mapping.items() if v != index}
                this.mapping[name] = index
        return this

    def samples(self, index):
        found = []
        for _line, cells in self.rows[:200]:
            if index < len(cells) and cells[index] and cells[index] not in found:
                found.append(cells[index])
            if len(found) == 3:
                break
        return found

    def columns(self):
        return [
            {
                "index": i,
                "header": header or _("Column %(number)s") % {"number": i + 1},
                "samples": [s[:80] for s in self.samples(i)],
            }
            for i, header in enumerate(self.headers)
        ]

    def remember(self):
        return {
            item.name: self.headers[index] if (index := self.mapping.get(item.name)) is not None else None
            for item in FIELDS
        }

    def missing_fields(self):
        return [f.name for f in FIELDS if f.required and self.mapping.get(f.name) is None]

    def currency(self):
        """The currency its prices are written in, if they say so."""
        column = self.mapping.get("price")
        if column is None:
            return None
        text = " ".join([self.headers[column], *self.samples(column)]).upper()
        found = [
            code
            for code, symbol in {"EUR": "€", "GBP": "£", "USD": "$"}.items()
            if symbol in text or re.search(rf"\b{code}\b", text)
        ]
        return found[0] if len(found) == 1 else None

    def vat_rates(self):
        """The percentages in the list, highest first."""
        column, found = self.mapping.get("vat"), set()
        for _line, cells in self.rows if column is not None else []:
            if column < len(cells) and cells[column] and is_vat(cells[column]):
                found.add(parse_vat(cells[column]))
        return [str(rate) for rate in sorted(found - {"reduced", "normal"}, reverse=True)]

    def new_reduced_rate(self, shop):
        """The shop's reduced rate, if it hasn't set one and the list leaves no doubt."""
        lower = [Decimal(rate) for rate in self.vat_rates() if 0 < Decimal(rate) < shop.tax_rate]
        return lower[0] if len(lower) == 1 else None

    def vat_reader(self, shop):
        """A function that says whether a cell means the reduced rate."""
        rates = [Decimal(rate) for rate in self.vat_rates()]
        normal = shop.tax_rate if shop else 0
        reduced = shop and (shop.reduced_tax_rate or self.new_reduced_rate(shop))

        def read(text):
            rate = parse_vat(text)
            if rate in {"reduced", "normal"}:
                return rate == "reduced"
            if not normal:  # The shop has no rates yet: compare with the rest of the list.
                return rate < max(rates, default=rate)
            if rate not in {normal, reduced}:
                raise ValueError(
                    _("The VAT rate “%(text)s” isn't one of your shop's rates") % {"text": text[:40]}
                )
            return rate != normal

        return read

    def check(self, shop=None):
        """Every product in the list, with what's wrong with it, if anything."""
        if self.missing_fields():
            return []

        def cell(cells, name):
            index = self.mapping.get(name)
            return cells[index] if index is not None and index < len(cells) else ""

        existing = list(shop.products.values("sku", "name", "option")) if shop else []
        known_skus = {product["sku"] for product in existing}
        by_name = {identity(p["name"], p["option"]): p["sku"] for p in existing}
        mark = find_decimal_mark(cell(cells, "price") for _line, cells in self.rows)
        has_categories = self.mapping.get("category") is not None
        read_vat = self.vat_reader(None if shop and shop.small_business else shop)

        result, seen, heading = [], {}, ""
        for line, cells in self.rows:
            filled = [text for text in cells if text]
            if len(filled) == 1 and not has_categories and not cell(cells, "price"):
                if len(filled[0]) <= 100:
                    heading = filled[0]  # "Bolts" on a line of its own.
                continue
            if cell(cells, "name").lower().rstrip(":") in TOTALS or cells == self.headers:
                continue
            if len(result) >= MAX_ROWS:
                raise BadFile(_("The file has more than %(limit)s products. Split it up.") % {"limit": MAX_ROWS})
            row = self.check_row(line, lambda name, cells=cells: cell(cells, name), mark, read_vat)
            if heading and not has_categories:
                row.values["category"] = heading
            key = identity(row.name, row.values.get("option", ""))
            if not row.sku:
                # Without a code, a product is recognised by its name next time.
                digest = hashlib.sha256(key.encode()).hexdigest()[:12]
                row.sku = row.values["sku"] = by_name.get(key, f"{AUTO_SKU}{digest}")
                clash = _("The same product is already on line %(line)s")
            else:
                clash = _("The same product code is already on line %(line)s")
            if row.sku in seen:
                row.errors.append(clash % {"line": seen[row.sku]})
            else:
                seen[row.sku] = line
            row.is_new = row.sku not in known_skus
            if row.is_new and self.mapping.get("stock") is None:
                row.values["stock"] = self.default_stock
            result.append(row)
        if not result:
            raise BadFile(_("The file has no products in it."))
        self.group_options(result)
        return result

    def check_row(self, line, cell, mark, read_vat):
        row = Row(line=line, sku=cell("sku"), name=" ".join(cell("name").split()))
        row.values = {"sku": row.sku, "name": row.name}
        if not row.name:
            row.errors.append(_("The name is empty"))
        for name, limit in {"sku": 64, "name": 200, "category": 100, "option": 60, "group": 64}.items():
            value = " ".join(cell(name).split())
            if len(value) > limit:
                row.errors.append(
                    _("“%(column)s” is longer than %(limit)s characters")
                    % {"column": LABELS[name], "limit": limit}
                )
            if value and name not in {"sku", "name"}:
                row.values[name] = value
        try:
            row.values["price"] = parse_price(cell("price"), mark)
        except ValueError as error:
            row.errors.append(str(error))

        # Cells left blank keep whatever the product already has.
        if text := cell("description"):
            row.values["description"] = text
        if text := cell("compare_at_price"):
            try:
                before = parse_price(text, mark)
            except ValueError:
                before = None
            is_sale = before and before > row.values.get("price", before)
            row.values["compare_at_price"] = before if is_sale else None
        if text := cell("stock"):
            try:
                row.values["stock"] = parse_stock(text, self.default_stock)
            except ValueError as error:
                row.errors.append(str(error))
        if text := cell("image_url"):
            try:
                validate_image_url(text)
                if len(text) > 500:
                    raise ValidationError(_("It is longer than 500 characters."))
                row.values["image_url"] = text
            except ValidationError as error:
                row.errors.append(_("The photo link doesn't work. %(reason)s") % {"reason": error.message})
        if text := cell("vat"):
            try:
                row.values["reduced_vat"] = read_vat(text)
            except ValueError as error:
                row.errors.append(str(error))
        # Anything else in this column, such as "3 parts", has no price per kg or litre.
        if (text := cell("content")) and (
            content := parse_content(text, self.headers[self.mapping["content"]])
        ):
            row.values["content_amount"], row.values["content_unit"] = content
        if text := cell("featured").lower():
            row.values["is_featured"] = text in YES
        if row.values.get("group") and not row.values.get("option"):
            del row.values["group"]
        return row

    def group_options(self, rows):
        """Rows with one name and different sizes are one product with options."""
        if self.mapping.get("group") is not None or self.mapping.get("option") is None:
            return
        names = Counter(row.name.lower() for row in rows if row.values.get("option"))
        for row in rows:
            if row.values.get("option") and names[row.name.lower()] > 1:
                row.values["group"] = row.name.lower()[:64]

    def suggest_theme(self, rows):
        with_photo = sum("image_url" in row.values for row in rows)
        if with_photo * 2 < len(rows):
            return Shop.Theme.CATALOGUE
        return Shop.Theme.SHOWCASE if len(rows) <= 24 else Shop.Theme.SHELF

    def not_in_list(self, shop, rows):
        """Products shoppers can see that this list doesn't mention."""
        mentioned = {row.sku for row in rows}  # Rows with problems still count.
        visible = shop.products.filter(is_active=True).values_list("pk", "sku")
        return [pk for pk, sku in visible if sku not in mentioned]


# --- Saving ---------------------------------------------------------------


def free_slug(name, taken):
    base = slugify(name)[:192] or "item"
    slug, n = base, 2
    while slug in taken:
        slug, n = f"{base}-{n}", n + 1
    taken.add(slug)
    return slug


@transaction.atomic
def save_products(shop, rows, hide=(), by=None):
    """Save the rows without problems. `hide` holds ids of products to take off
    sale, and `by` is who did it. Returns how many were added, updated and hidden."""
    Shop.objects.select_for_update().get(pk=shop.pk)  # One import at a time.
    rows = [row for row in rows if not row.errors]
    categories = {category.name.lower(): category for category in shop.categories.all()}

    def category_named(name):
        if name.lower() not in categories:
            icon = name.lower() if name.lower() in Category.Icon.values else Category.Icon.OTHER
            categories[name.lower()] = Category.objects.create(shop=shop, name=name, icon=icon)
        return categories[name.lower()]

    # Locked, so a sale made meanwhile isn't overwritten with an old stock number.
    current = shop.products.select_for_update().order_by("pk")
    existing = {product.sku: product for product in current}
    stock_before = {product.pk: product.stock for product in existing.values()}
    slugs = {product.slug for product in existing.values()}
    new, changed, fields = [], [], {"updated_at"}
    for row in rows:
        values = dict(row.values)
        category = values.pop("category", None)
        product = existing.get(values["sku"])
        if product is None:
            product = Product(
                shop=shop, category=category_named(category or DEFAULT_CATEGORY), **values
            )
            product.slug = free_slug(f"{product.name} {product.option}", slugs)
            new.append(product)
            continue
        if category:
            values["category"] = category_named(category)
        if product.compare_at_price and product.compare_at_price <= values["price"]:
            values.setdefault("compare_at_price", None)  # The sale is over.
        if product.hidden_by_list:
            values.update(is_active=True, hidden_by_list=False)
        for name, value in values.items():
            setattr(product, name, value)
        fields |= values.keys()
        product.updated_at = product._meta.get_field("updated_at").pre_save(product, False)
        changed.append(product)
    Product.objects.bulk_create(new, batch_size=500)
    Product.objects.bulk_update(changed, fields, batch_size=200)
    note_new(new, by)
    note_list(changed, stock_before, by)
    hidden = Product.objects.filter(shop=shop, pk__in=hide, is_active=True).update(
        is_active=False, hidden_by_list=True
    )
    return len(new), len(changed), hidden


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
         "compare_at_price", "group", "option", "vat", "content"]
    )  # fmt: skip
    for p in shop.products.select_related("category").order_by("sku"):
        row = [p.sku, p.name, p.category.name, p.price, p.stock, p.description, p.image_url,
               "yes" if p.is_featured else "no", p.compare_at_price, p.group, p.option,
               "reduced" if p.has_reduced_vat else "normal",
               content_text(p.content_amount, p.content_unit)]  # fmt: skip
        writer.writerow([safe_cell(cell) for cell in row])


def export_orders(orders, file):
    """The address columns are what carriers' own bulk label uploads ask for."""
    writer = csv.writer(file)
    writer.writerow(
        ["number", "date", "status", "payment", "name", "email", "address", "postal_code", "city",
         "country", "carrier", "tracking_number", "items", "subtotal", "discount", "shipping", "tax", "total", "currency"]
    )  # fmt: skip
    for o in orders.exclude(status="pending").prefetch_related("items"):
        items = "; ".join(f"{item.quantity} x {item.name}" for item in o.items.all())
        row = [o.number, f"{o.created_at:%Y-%m-%d}", o.status, o.payment_method, o.full_name,
               o.email, o.address, o.postal_code, o.city, o.country, o.carrier_name, o.tracking_number,
               items, o.subtotal, o.discount,
               o.shipping, o.tax, o.total, o.currency]  # fmt: skip
        writer.writerow([safe_cell(cell) for cell in row])
