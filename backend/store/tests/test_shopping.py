"""Prices, options, guests, and what shoppers can do with an order."""

from datetime import timedelta
from decimal import Decimal

from django.core import mail
from django.test import SimpleTestCase, override_settings
from django.utils import timezone

from store import checkout, jobs
from store.models import DiscountCode, Order, Shop
from store.pricing import calculate

from .base import ADDRESS, StoreTestCase


class PricingTests(SimpleTestCase):
    def total(self, subtotal, code=None, **shop):
        shop = Shop(**{"tax_rate": Decimal(0), "shipping_fee": Decimal(0), **shop})
        return calculate(shop, [(Decimal(subtotal), shop.tax_rate)], code)

    def test_tax_is_added_or_already_inside(self):
        added = self.total("119", tax_rate=Decimal(19))
        self.assertEqual((added.tax, added.total), (Decimal("22.61"), Decimal("141.61")))
        inside = self.total("119", tax_rate=Decimal(19), prices_include_tax=True)
        self.assertEqual((inside.tax, inside.total), (Decimal("19.00"), Decimal("119.00")))

    def test_free_shipping_counts_after_the_discount(self):
        shop = {"shipping_fee": Decimal(5), "free_shipping_over": Decimal(50)}
        self.assertEqual(self.total("50", **shop).shipping, 0)
        self.assertEqual(self.total("49.99", **shop).shipping, 5)
        code = DiscountCode(kind="amount", value=Decimal(10))
        self.assertEqual(self.total("55", code, **shop).shipping, 5)
        self.assertEqual(self.total("0", **shop).total, 0)

    def test_discount_never_goes_below_zero(self):
        self.assertEqual(self.total("5", DiscountCode(kind="amount", value=Decimal(9))).total, 0)


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="")
class ShoppingTests(StoreTestCase):
    def checkout(self, client=None, **extra):
        return (client or self.client).post("/api/checkout", {**ADDRESS, **extra}, format="json")

    def discount(self, **extra):
        return DiscountCode.objects.create(
            **{"shop": self.shop, "code": "SAVE", "kind": "percent", "value": 10, **extra}
        )

    def apply(self, code="SAVE"):
        return self.client.post("/api/cart/discount", {"code": code}, format="json")

    # Options

    def test_a_group_is_listed_once_but_every_option_can_be_found(self):
        small = self.make_product("Shirt", sku="S", group="shirt", option="Small")
        self.make_product("Shirt", sku="L", group="shirt", option="Large", stock=0)
        listed = self.client.get("/api/products?sort=name").json()["results"]
        self.assertEqual([p["name"] for p in listed], ["Red Book", "Shirt"])
        found = self.client.get("/api/products?query=large").json()["results"]
        self.assertEqual(found[0]["option"], "Large")
        detail = self.client.get(f"/api/products/{small.slug}").json()
        self.assertEqual([o["option"] for o in detail["options"]], ["Small", "Large"])

    def test_options_share_reviews(self):
        small = self.make_product("Shirt", sku="S", group="shirt", option="Small")
        large = self.make_product("Shirt", sku="L", group="shirt", option="Large")
        self.sign_in()
        review = {"rating": 5, "content": "Good"}
        self.client.post(f"/api/products/{small.slug}/reviews", review, format="json")
        again = self.client.post(f"/api/products/{large.slug}/reviews", review, format="json")
        self.assertEqual(again.status_code, 400)
        rating = self.client.get(f"/api/products/{large.slug}").json()["rating"]
        self.assertEqual(rating["count"], 1)

    def test_filters_and_sorting(self):
        self.make_product("Cheap", price="1.00", stock=0)
        self.make_product("Sale", price="5.00", compare_at_price=8)

        def names(query):
            return [p["name"] for p in self.client.get(f"/api/products?{query}").json()["results"]]

        self.assertEqual(names("sort=price"), ["Cheap", "Sale", "Red Book"])
        self.assertEqual(names("sort=-price&in_stock=true"), ["Red Book", "Sale"])
        self.assertEqual(names("on_sale=true"), ["Sale"])
        self.assertEqual(len(names("sort=nonsense")), 3)

    # Discounts

    def test_discount_problems_are_explained(self):
        self.assertEqual(self.apply().status_code, 400)
        self.add()
        self.assertIn("recognise", self.apply("NOPE").json()["detail"])
        code = self.discount(minimum_spend=15)
        self.assertIn("at least", self.apply().json()["detail"])
        self.add()
        self.assertEqual(self.apply(" save ").json()["discount"], "2.00")
        item = self.client.get("/api/cart").json()["items"][0]["id"]
        cart = self.client.patch(f"/api/cart/items/{item}", {"quantity": 1}, format="json").json()
        self.assertEqual((cart["discount"], bool(cart["discount_problem"])), ("0.00", True))
        self.assertEqual(self.checkout().status_code, 400)  # Never a silent price change.
        code.expires_at = timezone.now() - timedelta(minutes=1)
        code.save()
        self.assertIn("expired", self.apply().json()["detail"])

    def test_last_use_of_a_code_goes_to_one_order_and_comes_back(self):
        code = self.discount(max_uses=1)
        self.add()
        self.apply()
        self.assertEqual(self.checkout().status_code, 201)
        code.refresh_from_db()
        self.assertEqual(code.used, 1)
        checkout.cancel_unpaid(Order.objects.get())
        code.refresh_from_db()
        self.assertEqual(code.used, 0)

    def test_a_full_discount_needs_no_payment(self):
        self.discount(value=100)
        self.add()
        self.apply()
        self.checkout()
        self.assertEqual(Order.objects.get().status, "paid")

    def test_another_shops_code_does_not_work(self):
        self.discount(shop=self.make_shop("other"))
        self.add()
        self.assertEqual(self.apply().status_code, 400)

    # Guests and paying on delivery

    def test_guest_buys_and_finds_the_order_again(self):
        self.set_shop(accepts_pay_on_delivery=True, contact_email="owner@example.test")
        self.add(quantity=2)
        with self.captureOnCommitCallbacks(execute=True):
            number = self.checkout(payment_method="delivery").json()["number"]
        self.assertEqual({m.to[0] for m in mail.outbox}, {"ada@example.test", "owner@example.test"})
        self.assertEqual(self.client.get("/api/cart").json()["count"], 0)
        url = f"/api/orders/{number}"
        self.assertEqual(self.client.get(url).json()["status"], "confirmed")

        stranger = self.new_client()
        self.assertEqual(stranger.get(url).status_code, 404)
        wrong = {"email": "eve@example.test"}
        self.assertEqual(stranger.post(f"{url}/lookup", wrong, format="json").status_code, 404)
        self.assertEqual(stranger.post(f"{url}/lookup", {"key": ""}, format="json").status_code, 400)
        self.assertEqual(stranger.get(url).status_code, 404)
        key = {"key": Order.objects.get().access_key}
        self.assertEqual(stranger.post(f"{url}/lookup", key, format="json").status_code, 200)
        self.assertEqual(stranger.get(url).status_code, 200)

    def test_unavailable_ways_to_pay_are_refused(self):
        self.add()
        for method in ["delivery", "bitcoin", None, ["card"]]:
            with self.subTest(method):
                self.assertEqual(self.checkout(payment_method=method).status_code, 400)
        self.assertEqual(self.stock(), 5)

    def test_a_price_change_is_never_silent(self):
        self.add()
        self.product.price = "12.00"
        self.product.save()
        old = self.checkout(expected_total="10.50")
        self.assertEqual((old.status_code, self.stock()), (400, 5))
        self.assertIn("€12.60", old.json()["detail"])
        self.assertEqual(self.checkout(expected_total="12.60").status_code, 201)

    def test_enormous_orders_are_refused(self):
        self.product.price, self.product.stock = "99999999.99", 1000
        self.product.save()
        self.add(quantity=1000)
        self.assertEqual(self.checkout().status_code, 400)

    def test_checkout_is_rate_limited(self):
        codes = [self.checkout().status_code for _ in range(11)]
        self.assertEqual((codes[9], codes[10]), (400, 429))

    def test_order_again(self):
        self.sign_in()
        self.add(quantity=3)
        number = self.checkout().json()["number"]
        self.client.post(f"/api/orders/{number}/demo-payment")
        result = self.client.post(f"/api/orders/{number}/reorder").json()
        self.assertEqual((result["cart"]["count"], result["skipped"]), (2, []))
        result = self.client.post(f"/api/orders/{number}/reorder").json()
        self.assertEqual((result["cart"]["count"], result["skipped"]), (2, ["Red Book"]))

    def test_verified_reviews(self):
        self.sign_in()
        url = "/api/products/red-book/reviews"
        self.client.post(url, {"rating": 5, "content": "Good"}, format="json")
        self.assertFalse(self.client.get(url).json()[0]["is_verified"])
        self.add()
        self.client.post(f"/api/orders/{self.checkout().json()['number']}/demo-payment")
        self.assertTrue(self.client.get(url).json()[0]["is_verified"])

    def test_back_in_stock_is_sent_once(self):
        url = "/api/products/red-book/stock-alert"
        data = {"email": "Ada@example.test"}
        self.assertEqual(self.client.post(url, data, format="json").status_code, 400)
        self.product.stock = 0
        self.product.save()
        for _ in range(2):
            self.assertEqual(self.client.post(url, data, format="json").status_code, 204)
        jobs.send_stock_alerts()
        self.assertEqual(mail.outbox, [])
        self.product.stock = 1
        self.product.save()
        jobs.send_stock_alerts()
        jobs.send_stock_alerts()
        self.assertEqual(len(mail.outbox), 1)
