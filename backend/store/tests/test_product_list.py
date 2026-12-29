import io
from datetime import timedelta
from decimal import Decimal

import openpyxl
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from django.utils import timezone

from accounts.models import User
from store import jobs
from store.manage_views import SAMPLE_CSV
from store.models import Category, ListDraft, Product, Shop
from store.product_list import ProductList, export_products, parse_price, parse_stock, save_products
from store.tables import MAX_BYTES, BadFile, read_tables

from .base import StoreTestCase


def excel(*sheets):
    book = openpyxl.Workbook()
    book.remove(book.active)
    for rows in sheets:
        sheet = book.create_sheet()
        for row in rows:
            sheet.append(row)
    file = io.BytesIO()
    book.save(file)
    return file.getvalue()


def check(data, shop=None, **changes):
    products = ProductList.read(data.encode() if isinstance(data, str) else data)
    for name, value in changes.items():
        setattr(products, name, value)
    return products.check(shop)


def columns(header):
    """What each column was taken for."""
    products = ProductList.read(f"{header}\nx,y,z,x,y,z".encode())
    return {name: products.headers[index] for name, index in products.mapping.items()}


class ReadingTests(SimpleTestCase):
    def test_a_supplier_price_list(self):
        rows = check(excel([
            ["Miller Hardware Ltd"],
            ["Price list autumn 2026"],
            [],
            ["Stock Code", "Description", "Cost Price", "RRP", "Selling Price (GBP)", "Qty on hand"],
            ["Bolts"],
            [100200, "HEX BOLT M8 x 40", 0.12, 0.50, 0.45, 1200],
            ["0077", "HEX BOLT M8 x 60", 0.15, 0.55, 0.549999999, -3],
            ["Paint"],
            ["P-1", "White paint 5L", 9, 20, 1299.5, None],
            ["Total", None, None, None, None, 1197],
        ]))  # fmt: skip
        got = [
            (r.sku, r.name, r.values["category"], str(r.values["price"]), r.values.get("stock"))
            for r in rows
            if not r.errors
        ]
        self.assertEqual(got, [
            ("100200", "HEX BOLT M8 x 40", "Bolts", "0.45", 1200),
            ("0077", "HEX BOLT M8 x 60", "Bolts", "0.55", 0),
            ("P-1", "White paint 5L", "Paint", "1299.50", None),
        ])  # fmt: skip

    def test_a_german_list(self):
        text = "Artikelnr.;Bezeichnung;Warengruppe;EK netto;VK brutto;Bestand\n"
        text += "1;Tischlampe Größe L;Lampen;12,00;1.299,00 €;3\n2;Birne;Lampen;1,00;2.499;ja\n"
        rows = check(text.encode("cp1252"))
        self.assertEqual([str(r.values["price"]) for r in rows], ["1299.00", "2499.00"])
        self.assertEqual((rows[0].name, rows[1].values["stock"]), ("Tischlampe Größe L", 10))

    def test_what_the_owner_pays_is_never_taken_for_the_price(self):
        for header in ["Cost price", "Purchase Price", "Wholesale price", "EK-Preis", "Trade price",
                       "CostPrice", "Price (cost)", "Total price", "Supplier price"]:  # fmt: skip
            with self.subTest(header):
                self.assertNotIn("price", columns(f"Name,{header}"))
        self.assertEqual(columns("Name,Cost Price,Price")["price"], "Price")

    def test_columns(self):
        self.assertEqual(
            columns("Item No,Brand Name,Product Name,Retail Price Inc VAT,Stock Level,Product Group"),
            {"sku": "Item No", "name": "Product Name", "price": "Retail Price Inc VAT",
             "stock": "Stock Level", "category": "Product Group"},
        )  # fmt: skip
        self.assertEqual(columns("code,description,price")["name"], "description")
        self.assertEqual(columns("Product_Name,unitPrice")["price"], "unitPrice")
        self.assertNotIn("image_url", columns("name,price,image"))  # Not links.
        self.assertEqual(columns("name,group,size,price")["category"], "group")
        self.assertEqual(columns("name,category,group,option,price")["group"], "group")
        self.assertEqual(columns("foo,bar"), {})

    def test_no_header_row(self):
        products = ProductList.read(b"photo frame,12.50\ncolor pencils,3.00")
        self.assertEqual(products.missing_fields(), ["name", "price"])
        self.assertEqual(products.columns()[0]["samples"], ["photo frame", "color pencils"])
        products.mapping = {"name": 0, "price": 1}
        self.assertEqual(len(products.check()), 2)

    def test_prices(self):
        good = {
            "19.99": "19.99", "12,50": "12.50", "$1,299.00": "1299.00", "1.299,00 €": "1299.00",
            "EUR 5": "5.00", "19,-": "19.00", "1'299.00": "1299.00", "1,299": "1299.00",
            "0.125": "0.13", "1.2990": "1.30", "1 299,50": "1299.50", "1.299.000": "1299000.00",
        }  # fmt: skip
        for text, price in good.items():
            with self.subTest(text):
                self.assertEqual(parse_price(text), Decimal(price))
        self.assertEqual(parse_price("1.299", ","), 1299)
        self.assertEqual(parse_price("1.299", "."), Decimal("1.30"))
        for text in ["", "free", "0", "-5", "NaN", "1e5", "10-20", "1.299", "1,2,3.4.5", "9" * 40]:
            with self.subTest(text), self.assertRaises(ValueError):
                parse_price(text)

    def test_stock(self):
        cases = {"12": 12, "12.0": 12, "1,200": 1200, "-4": 0, "10+": 10, "> 10": 10, "5 pcs": 5,
                 "In stock": 7, "sold out": 0, "0": 0, "1": 1, "9" * 30: 1_000_000}  # fmt: skip
        for text, stock in cases.items():
            with self.subTest(text):
                self.assertEqual(parse_stock(text, 7), stock)
        with self.assertRaises(ValueError):
            parse_stock("ask us", 7)

    def test_sizes_become_options(self):
        rows = check("name,size,price\nShirt,S,5\nshirt,M,5\nCap,One,3\nShirt,M,6\n")
        self.assertEqual([r.values.get("group") for r in rows], ["shirt", "shirt", None, "shirt"])
        self.assertIn("already on line 3", rows[3].errors[0])

    def test_problems_are_explained_per_row(self):
        rows = check("sku,name,price,stock\nA,,1,1\nB,Lamp,ask,1\nC,Lamp,1,many\nC,Bed,1,1\nD,Ok,1,1")
        self.assertEqual([bool(r.errors) for r in rows], [True, True, True, True, False])
        self.assertIn("line 4", rows[3].errors[0])

    def test_the_best_sheet_is_used(self):
        rows = check(excel([["Notes"], ["Hello", "there"]], [["Name", "Price"], ["Lamp", 5]]))
        self.assertEqual(rows[0].name, "Lamp")

    def test_unusable_files(self):
        old_excel = b"\xd0\xcf\x11\xe0" + b"0" * 100
        for data in [b"", b"\n\n", b"%PDF-1.4", b"\x89PNG\r\n", b"PK\x03\x04broken", old_excel,
                     b"name,price", b"a\x00b", b"x" * (MAX_BYTES + 1)]:  # fmt: skip
            with self.subTest(data[:10]), self.assertRaises(BadFile):
                ProductList.read(data)
        with self.assertRaises(BadFile):
            check("name,price\n" + "".join(f"P{i},1\n" for i in range(5001)))
        self.assertEqual(len(check("name,price\n" + "".join(f"P{i},1\n" for i in range(5000)))), 5000)

    def test_utf16_and_tabs(self):
        self.assertEqual(read_tables("a\tb\né\t1".encode("utf-16"))[0][1], (2, ["é", "1"]))


    def test_theme_suits_the_list(self):
        def suggest(photos, total):
            lines = [f"P{i},1,{'https://x.test/1.jpg' if i < photos else ''}\n" for i in range(total)]
            products = ProductList.read(("name,price,photo\n" + "".join(lines)).encode())
            return products.suggest_theme(products.check())

        self.assertEqual(suggest(2, 10), "catalogue")
        self.assertEqual(suggest(9, 10), "showcase")
        self.assertEqual(suggest(60, 80), "shelf")


class SavingTests(StoreTestCase):
    def save(self, text, **kwargs):
        return save_products(self.shop, check(text, self.shop), **kwargs)

    def test_sample_file_is_valid(self):
        rows = check(SAMPLE_CSV.read_bytes())
        self.assertEqual([r.errors for r in rows if r.errors], [])
        self.assertEqual(sum(r.values.get("group") == "t-shirt" for r in rows), 4)
        self.assertTrue(all(r.values.get("image_url") for r in rows))

    def test_adds_updates_and_reuses_categories(self):
        done = self.save("sku,name,category,price,stock\nRED-BOOK,Redder Book,books,12.50,\nN,Lamp,Home,5,7")
        self.assertEqual(done, (1, 1, 0))
        self.product.refresh_from_db()
        self.assertEqual((self.product.name, self.product.stock), ("Redder Book", 5))
        self.assertEqual(self.product.slug, "red-book")  # Links keep working.
        self.assertEqual(Category.objects.count(), 2)

    def test_a_list_without_codes_updates_the_same_products(self):
        self.assertEqual(self.save("name,price\nRed Book,11\nLamp,5\n"), (1, 1, 0))
        self.assertEqual(self.save("name,price\nred  book,12\nLAMP,6\n"), (0, 2, 0))
        lamp = Product.objects.get(name="LAMP")
        self.assertEqual((lamp.price, lamp.stock, lamp.category.name), (6, 10, "Products"))
        self.product.refresh_from_db()
        self.assertEqual((self.product.sku, self.product.stock), ("RED-BOOK", 5))
        self.assertEqual(self.client.get(f"/api/products/{lamp.slug}").json()["sku"], "")
        self.assertEqual(self.client.get("/api/products?query=auto").json()["count"], 0)
        self.assertEqual(self.client.get("/api/products?query=red-b").json()["count"], 1)

    def test_products_missing_from_the_list_can_be_hidden_and_come_back(self):
        mine = self.make_product("Mine", is_active=False)
        products = ProductList.read(b"sku,name,price\nN,Lamp,5\nBAD,Broken,?")
        rows = products.check(self.shop)
        hide = products.not_in_list(self.shop, rows)
        self.assertEqual(save_products(self.shop, rows, hide), (1, 0, 1))
        self.save(f"sku,name,price\nRED-BOOK,Red Book,5\n{mine.sku},Mine,5")
        self.product.refresh_from_db()
        mine.refresh_from_db()
        self.assertEqual((self.product.is_active, mine.is_active), (True, False))

    def test_a_sale_ends_when_the_price_goes_up(self):
        self.save("sku,name,price,compare_at_price\nA,Shirt,10,15\nB,Cap,10,10")
        shirt = Product.objects.get(sku="A")
        self.assertEqual(shirt.compare_at_price, 15)
        self.assertIsNone(Product.objects.get(sku="B").compare_at_price)
        self.save("sku,name,price\nA,Shirt,20")
        shirt.refresh_from_db()
        self.assertIsNone(shirt.compare_at_price)

    def test_same_names_get_different_addresses(self):
        self.save("sku,name,price\nA,Lamp,1\nB,Lamp,1\nC,Red Book,1")
        slugs = set(Product.objects.values_list("slug", flat=True))
        self.assertEqual(slugs, {"red-book", "red-book-2", "lamp", "lamp-2"})

    def test_export_can_be_imported_again_and_is_safe_to_open(self):
        self.save("name,size,price\nShirt,S,5\nShirt,M,5")
        self.product.description = "=HYPERLINK(1)"
        self.product.save()
        file = io.StringIO()
        export_products(self.shop, file)
        self.assertIn("'=HYPERLINK", file.getvalue())
        rows = check(file.getvalue(), self.shop)
        self.assertEqual([(r.errors, r.is_new) for r in rows], [([], False)] * 3)
        book = next(row for row in rows if row.sku == "RED-BOOK")
        self.assertEqual(book.values["description"], "=HYPERLINK(1)")


class TryingTests(StoreTestCase):
    """The API: see your shop first, sign up after."""

    def setUp(self):
        super().setUp()
        self.visitor = self.new_client(shop="")

    def upload(self, text="Name,Price\nLamp,€5.00\n", client=None):
        file = SimpleUploadedFile("my list.csv", text.encode())
        return (client or self.visitor).post("/api/list", {"file": file})

    def change(self, **data):
        return self.visitor.patch("/api/list", data, format="json")

    def test_a_new_shop_starts_with_its_countrys_vat(self):
        self.upload("Name,Price,VAT\nBread,2.00,7%\nLamp,5.00,19%\n")
        account = {"email": "new@example.test", "password": "correct-horse-9", "first_name": "New"}
        self.visitor.post("/api/auth/register", account, format="json")
        shop = {"name": "Lights", "slug": "lights", "country": "DE"}
        self.visitor.post("/api/manage/shop", shop, format="json")
        self.assertEqual(self.visitor.post("/api/manage/import/confirm").json()["added"], 2)
        made = Shop.objects.get(slug="lights")
        self.assertEqual(
            (made.tax_rate, made.reduced_tax_rate, made.prices_include_tax), (19, 7, True)
        )
        self.assertEqual(made.vat_rate(made.products.get(name="Bread")), 7)

    def test_from_a_list_to_a_shop(self):
        draft = self.upload().json()
        self.assertEqual((draft["to_add"], draft["currency"]), (1, "EUR"))
        self.assertEqual((draft["rows"][0]["price"], draft["rows"][0]["sku"]), ("5.00", ""))
        self.assertEqual(Product.objects.count(), 1)
        self.assertEqual(self.new_client(shop="").get("/api/list").status_code, 404)

        self.assertEqual(self.change(default_stock=3).json()["rows"][0]["stock"], 3)
        account = {"email": "new@example.test", "password": "correct-horse-9", "first_name": "New", "last_name": "Owner"}
        self.visitor.post("/api/auth/register", account, format="json")
        self.visitor.post("/api/manage/shop", {"name": "Lights", "slug": "lights"}, format="json")
        self.assertEqual(self.visitor.get("/api/list").json()["to_add"], 1)
        done = self.visitor.post("/api/manage/import/confirm").json()
        self.assertEqual(done, {"added": 1, "updated": 0, "hidden": 0})
        self.assertEqual(Product.objects.get(name="Lamp").stock, 3)
        self.assertEqual(self.visitor.get("/api/list").status_code, 404)
        self.assertEqual(ListDraft.objects.count(), 0)

    def test_answering_which_column_is_which(self):
        draft = self.upload("Ware,Kostet\nLamp,5\n").json()
        self.assertEqual((draft["missing_fields"], draft["rows"]), (["name", "price"], []))
        for wrong in [{"name": 9}, {"nope": 0}, {"name": -1}, {"name": 0, "price": 0}, "x"]:
            with self.subTest(wrong):
                self.assertEqual(self.change(mapping=wrong).status_code, 400)
        self.assertEqual(self.change(mapping={"name": 0, "price": 1}).json()["to_add"], 1)

    def test_answers_are_remembered_for_the_next_list(self):
        Shop.objects.filter(pk=self.shop.pk).update(owner=self.user)
        self.visitor.force_login(self.user)
        self.upload("Ware,Kostet,Stock\nLamp,5,1\n")
        self.change(mapping={"name": 0, "price": 1, "stock": None})
        self.visitor.post("/api/manage/import/confirm")
        again = self.upload("Stock,Kostet,Ware\n1,6,Lamp\n").json()
        self.assertEqual((again["missing_fields"], again["to_update"]), ([], 1))
        self.assertEqual(again["not_in_list"], 1)
        stock = next(f for f in again["fields"] if f["name"] == "stock")
        self.assertIsNone(stock["column"])
        self.visitor.post("/api/manage/import/confirm", {"hide_missing": True}, format="json")
        self.product.refresh_from_db()
        self.assertFalse(self.product.is_active)

    def test_limits_and_cleaning_up(self):
        self.assertEqual(self.upload("").status_code, 400)
        self.assertEqual(self.visitor.post("/api/manage/import/confirm").status_code, 403)
        self.upload()
        self.upload()
        self.assertEqual(ListDraft.objects.count(), 1)
        self.visitor.delete("/api/list")
        self.assertEqual(ListDraft.objects.count(), 0)
        self.upload()
        ListDraft.objects.update(created_at=timezone.now() - timedelta(days=8))
        jobs.delete_old_drafts()
        self.assertEqual(ListDraft.objects.count(), 0)
        User.objects.create_user("c@example.test", "x")
        codes = [self.upload().status_code for _ in range(40)]
        self.assertEqual((codes[0], codes[-1]), (201, 429))
