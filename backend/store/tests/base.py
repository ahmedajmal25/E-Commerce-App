from decimal import Decimal

from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient

from accounts.models import User
from store.models import Category, Product, Shop

ADDRESS = {
    "full_name": "Ada Shopper",
    "address": "1 Main Street",
    "city": "Springfield",
    "postal_code": "12345",
    "country": "United States",
}


class StoreTestCase(TestCase):
    def setUp(self):
        cache.clear()  # Sign-in rate limits are kept in the cache.
        self.client = APIClient()
        self.shop = Shop.objects.create(name="Test shop", slug="test", tax_rate=Decimal("5"))
        self.category = Category.objects.create(shop=self.shop, name="Books")
        self.product = self.make_product("Red Book", price="10.00", stock=5)
        self.user = User.objects.create_user("ada@example.test", "correct-horse-9", first_name="Ada")

    def make_product(self, name, price="10.00", stock=5, **extra):
        return Product.objects.create(
            **{
                "shop": self.shop,
                "category": self.category,
                "sku": name.upper().replace(" ", "-"),
                "name": name,
                "price": Decimal(price),
                "stock": stock,
                **extra,
            }
        )

    def sign_in(self, user=None):
        self.client.force_login(user or self.user)

    def add(self, product=None, quantity=1):
        return self.client.post(
            "/api/cart/items",
            {"product_id": (product or self.product).pk, "quantity": quantity},
            format="json",
        )

    def stock(self, product=None):
        return Product.objects.get(pk=(product or self.product).pk).stock
