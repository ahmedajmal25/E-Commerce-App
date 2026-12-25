from store.models import Category

from .base import StoreTestCase


class SuggestionTests(StoreTestCase):
    def suggest(self, query):
        return self.client.get("/api/suggestions", {"query": query}).json()

    def names(self, query):
        return [p["name"] for p in self.suggest(query)["products"]]

    def test_matches_mid_word_with_names_that_start_first(self):
        bikes = Category.objects.create(shop=self.shop, name="Cycles")
        self.make_product("City Bicycle", category=bikes)
        self.make_product("Cycle Lock")
        self.make_product("Bell", category=bikes)
        self.assertEqual(self.names("cycle"), ["Cycle Lock", "City Bicycle", "Bell"])
        self.assertEqual(self.names("CYCLE  city"), ["City Bicycle"])
        self.assertEqual([c["slug"] for c in self.suggest("ycl")["categories"]], ["cycles"])

    def test_short_queries_find_nothing(self):
        self.assertEqual(self.suggest(" r "), {"categories": [], "products": []})

    def test_only_this_shops_visible_products(self):
        other = self.make_shop("other")
        category = Category.objects.create(shop=other, name="Red things")
        self.make_product("Red Foreign", shop=other, category=category)
        self.make_product("Red Hidden", is_active=False)
        self.assertEqual(self.names("red"), ["Red Book"])
        self.assertEqual(self.suggest("red")["categories"], [])

    def test_closed_shop_suggests_nothing(self):
        self.set_shop(is_published=False)
        response = self.client.get("/api/suggestions", {"query": "red"})
        self.assertEqual(response.status_code, 404)

    def test_options_appear_once_and_at_most_six_in_fixed_queries(self):
        for size in "SML":
            self.make_product(f"Shirt {size}", group="shirt", option=size)
        self.assertEqual(self.names("shirt"), ["Shirt S"])
        for number in range(8):
            self.make_product(f"Shirt print {number}")
        with self.assertNumQueries(4):  # Its language, the shop, its categories and products.
            found = self.names("shirt")
        self.assertEqual(len(found), 6)
