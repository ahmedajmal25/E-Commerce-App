import io

from store.csv_import import BadFile, decode, export_products, read_products, save_products
from store.manage_views import SAMPLE_CSV
from store.models import Category, Product

from .base import StoreTestCase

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

    def test_options_and_sale_prices(self):
        header = "sku,name,category,price,compare_at_price,group,option\n"
        self.assertIn("higher", self.errors("A,B,C,10,9,,", header))
        self.assertIn("option", self.errors("A,B,C,10,,shirt,", header))
        rows = self.read(header + "A,Shirt,C,10,15,shirt,Small\n")
        save_products(self.shop, rows)
        shirt = Product.objects.get(sku="A")
        self.assertEqual((shirt.group, shirt.option, str(shirt)), ("shirt", "Small", "Shirt (Small)"))
        # Raising the price past the old "before" price ends the sale.
        save_products(self.shop, self.read("sku,name,category,price\nA,Shirt,C,20\n"))
        shirt.refresh_from_db()
        self.assertIsNone(shirt.compare_at_price)

    def test_export_can_be_imported_again_and_is_safe_to_open(self):
        self.product.description = "=HYPERLINK(1)"
        self.product.save()
        file = io.StringIO()
        export_products(self.shop, file)
        self.assertIn("'=HYPERLINK", file.getvalue())
        rows = self.read(file.getvalue())
        self.assertEqual((rows[0].errors, rows[0].is_new), ([], False))
