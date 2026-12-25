from store.models import AUTO_SKU, Category, Product, Review

from .base import StoreTestCase


class CatalogueTests(StoreTestCase):
    def names(self, query=""):
        return {p["name"] for p in self.client.get(f"/api/products{query}").json()["results"]}

    def test_search_category_featured_and_exclude(self):
        games = Category.objects.create(shop=self.shop, name="Games")
        self.make_product("Blue Chess", category=games, is_featured=True)
        self.assertEqual(self.names("?query=red"), {"Red Book"})
        self.assertEqual(self.names("?query=blue games"), {"Blue Chess"})
        self.assertEqual(self.names("?query=nothing"), set())
        self.assertEqual(self.names("?category=games"), {"Blue Chess"})
        self.assertEqual(self.names("?featured=true"), {"Blue Chess"})
        self.assertEqual(self.names("?exclude=red-book"), {"Blue Chess"})

    def test_hidden_and_other_shops_products_do_not_show(self):
        self.make_product("Hidden", is_active=False)
        other = self.make_shop("other")
        category = Category.objects.create(shop=other, name="Books")
        foreign = self.make_product("Foreign", shop=other, category=category)
        self.assertEqual(self.names(), {"Red Book"})
        self.assertEqual(self.client.get("/api/products/hidden").status_code, 404)
        self.assertEqual(self.client.get("/api/products/foreign").status_code, 404)
        self.assertEqual(self.add(foreign).status_code, 404)

    def test_lists_show_the_shops_codes_but_not_ours(self):
        self.make_product("Pen", sku=f"{AUTO_SKU}1a2b")
        self.make_product("Ink", sku="INK-7")
        found = self.client.get("/api/products").json()["results"]
        codes = {p["name"]: p["sku"] for p in found}
        self.assertEqual((codes["Pen"], codes["Ink"]), ("", "INK-7"))

    def test_same_name_gets_its_own_slug(self):
        twin = self.make_product("Red Book", sku="OTHER")
        self.assertEqual(twin.slug, "red-book-2")

    def test_empty_categories_are_left_out(self):
        Category.objects.create(shop=self.shop, name="Empty")
        self.assertEqual([c["name"] for c in self.client.get("/api/categories").json()], ["Books"])


class ReviewTests(StoreTestCase):
    url = "/api/products/red-book/reviews"

    def post(self, rating=4, content="Good"):
        return self.client.post(self.url, {"rating": rating, "content": content}, format="json")

    def test_needs_an_account(self):
        self.assertEqual(self.post().status_code, 403)

    def test_one_review_each_and_rating_summary(self):
        self.sign_in()
        self.assertEqual(self.post().status_code, 201)
        self.assertEqual(self.post().status_code, 400)
        rating = self.client.get("/api/products/red-book").json()["rating"]
        self.assertEqual((rating["average"], rating["count"]), (4.0, 1))
        self.assertEqual(rating["breakdown"], {"5": 0, "4": 1, "3": 0, "2": 0, "1": 0})

    def test_rating_must_be_1_to_5(self):
        self.sign_in()
        self.assertEqual(self.post(rating=6).status_code, 400)
        self.assertEqual(self.post(rating=0).status_code, 400)

    def test_only_the_author_can_change_it(self):
        self.sign_in()
        url = f"/api/reviews/{self.post().json()['id']}"
        self.assertTrue(self.client.patch(url, {"rating": 2}, format="json").json()["edited_at"])

        self.sign_in(type(self.user).objects.create_user("eve@example.test", "x"))
        self.assertEqual(self.client.patch(url, {"rating": 1}, format="json").status_code, 404)
        self.assertEqual(self.client.delete(url).status_code, 404)
        self.assertEqual(Review.objects.get().rating, 2)


class WishlistTests(StoreTestCase):
    def test_add_twice_then_remove(self):
        self.assertEqual(self.client.get("/api/wishlist").status_code, 403)
        self.sign_in()
        for _ in range(2):
            self.client.post("/api/wishlist", {"product_id": self.product.pk}, format="json")
        self.assertEqual(len(self.client.get("/api/wishlist").json()), 1)
        self.client.delete(f"/api/wishlist/{self.product.pk}")
        self.assertEqual(self.client.get("/api/wishlist").json(), [])
        self.assertTrue(Product.objects.filter(pk=self.product.pk).exists())
