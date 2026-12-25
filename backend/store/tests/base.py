from decimal import Decimal

from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import User
from store.models import Category, Product, Shop

ADDRESS = {
    "email": "ada@example.test",
    "full_name": "Ada Shopper",
    "address": "1 Main Street",
    "city": "Springfield",
    "postal_code": "12345",
    "country": "DE",
}


class StoreTestCase(TestCase):
    def setUp(self):
        cache.clear()  # Sign-in rate limits are kept in the cache.
        self.client = self.new_client()
        self.shop = self.make_shop("test")
        self.category = Category.objects.create(shop=self.shop, name="Books")
        self.product = self.make_product("Red Book", price="10.00", stock=5)
        self.user = User.objects.create_user(
            "ada@example.test", "correct-horse-9", first_name="Ada", email_confirmed_at=timezone.now()
        )

    def new_client(self, shop="test", **options):
        """Another browser. Next.js would set X-Shop from the subdomain."""
        return APIClient(**options, HTTP_X_SHOP=shop)

    def make_shop(self, slug, **extra):
        return Shop.objects.create(
            **{
                "name": f"{slug} shop", "slug": slug, "is_published": True,
                "tax_rate": Decimal("5"), **extra,
            }
        )  # fmt: skip

    def set_shop(self, **values):
        Shop.objects.filter(pk=self.shop.pk).update(**values)
        self.shop.refresh_from_db()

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
