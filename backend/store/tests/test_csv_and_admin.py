from django.core.files.uploadedfile import SimpleUploadedFile

from accounts.models import User
from store.admin import SAMPLE_CSV
from store.csv_import import BadFile, decode, read_products, save_products
from store.models import Category, Order, Product

from .base import ADDRESS, StoreTestCase

HEADER = "sku,name,category,price,stock\n"


class CsvTests(StoreTestCase):
    def read(self, text):
        return read_products(self.shop, text)

    def errors(self, line, header=HEADER):
        return " ".join(self.read(header + line)[0].errors)

    def test_sample_file_is_valid(self):
        self.assertEqual([r.errors for r in self.read(SAMPLE_CSV.read_text()) if r.errors], [])

    def test_adds_updates_and_reuses_categories(self):
        rows = self.read(HEADER + "RED-BOOK,Redder Book,books,12.50,\nNEW,Lamp,Home,5,7\n")
        self.assertEqual(save_products(self.shop, rows), (1, 1))
        self.product.refresh_from_db()
        self.assertEqual((self.product.name, self.product.stock), ("Redder Book", 5))
        self.assertEqual(self.product.slug, "red-book")  # Links keep working.
        self.assertEqual(Category.objects.count(), 2)
        self.assertEqual(Product.objects.get(sku="NEW").category.icon, "home")

    def test_bad_rows_are_explained_and_skipped(self):
        self.assertIn("price", self.errors("A,B,C,free,1"))
        self.assertIn("price", self.errors("A,B,C,0,1"))
        self.assertIn("price", self.errors("A,B,C,-5,1"))
        self.assertIn("price", self.errors("A,B,C,NaN,1"))
        self.assertIn("stock", self.errors("A,B,C,1,-1"))
        self.assertIn("name is empty", self.errors("A,,C,1,1"))
        self.assertIn("price", self.errors("A,B"))
        self.assertIn("too many columns", self.errors("A,B,C,1,1,extra"))
        self.assertIn(
            "image_url",
            self.errors("A,B,C,1,javascript:alert(1)", "sku,name,category,price,image_url\n"),
        )
        rows = self.read(HEADER + "A,One,C,1,1\nA,Two,C,1,1\n")
        self.assertIn("line 2", rows[1].errors[0])
        self.assertEqual(save_products(self.shop, rows), (1, 0))

    def test_excel_formats(self):
        rows = self.read(decode("\ufeffSKU;Name;Category;Price\nA;Lampe;Home;12,50\n".encode()))
        self.assertEqual((rows[0].errors, str(rows[0].values["price"])), ([], "12.50"))

    def test_unusable_files(self):
        for text in ["", "sku,name\nA,B", HEADER, "sku,sku,name,category,price\n1,2,3,4,5"]:
            with self.subTest(text), self.assertRaises(BadFile):
                self.read(text)
        with self.assertRaises(BadFile):
            decode("é".encode("latin-1"))


class AdminTests(StoreTestCase):
    url = "/admin/store/product/import/"

    def setUp(self):
        super().setUp()
        self.sign_in(User.objects.create_superuser("boss@example.test", "x"))

    def test_preview_saves_nothing_until_confirmed(self):
        file = SimpleUploadedFile("p.csv", (HEADER + "N,<b>New</b>,Home,5,1\nX,Bad,Home,?,1").encode())
        page = self.client.post(self.url, {"file": file})
        self.assertContains(page, "&lt;b&gt;New&lt;/b&gt;")
        self.assertContains(page, "should be a plain number")
        self.assertEqual(Product.objects.count(), 1)
        self.client.post(self.url, {"confirm": "1"})
        self.assertEqual(Product.objects.count(), 2)

    def test_customers_cannot_import(self):
        self.sign_in()
        self.assertEqual(self.client.get(self.url).status_code, 302)

    def test_admin_pages_load(self):
        for page in ["shop", "category", "product", "review", "order"]:
            self.assertEqual(self.client.get(f"/admin/store/{page}/").status_code, 200)
        self.assertEqual(self.client.get("/admin/accounts/user/add/").status_code, 200)
        self.assertEqual(self.client.get("/admin/store/product/add/").status_code, 200)
        self.assertEqual(self.client.get(self.url + "sample/").status_code, 200)

    def test_order_actions(self):
        order = Order.objects.create(
            shop=self.shop, user=self.user, currency="USD", status="paid",
            subtotal=20, tax=1, total=21, email="a@example.test", **ADDRESS,
        )
        order.items.create(product=self.product, name="Red Book", price=10, quantity=2)
        self.assertEqual(self.client.get(f"/admin/store/order/{order.pk}/change/").status_code, 200)

        def act(action):
            self.client.post("/admin/store/order/", {"action": action, "_selected_action": order.pk})
            order.refresh_from_db()
            return order.status

        self.assertEqual(act("mark_delivered"), "paid")
        self.assertEqual(act("cancel_paid"), "cancelled")
        self.assertEqual(act("cancel_paid"), "cancelled")
        self.assertEqual(self.stock(), 7)
        self.assertEqual(act("mark_shipped"), "cancelled")
