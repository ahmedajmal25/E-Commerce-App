import hashlib
import hmac
import json
import time
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import stripe
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone

from accounts.models import User
from store import checkout
from store.models import Order

from .base import ADDRESS, StoreTestCase


class CheckoutTestCase(StoreTestCase):
    def setUp(self):
        super().setUp()
        self.sign_in()

    def checkout(self, **changes):
        return self.client.post("/api/checkout", {**ADDRESS, **changes}, format="json")


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="")
class DemoCheckoutTests(CheckoutTestCase):
    def pay(self, number):
        return self.client.post(f"/api/orders/{number}/demo-payment")

    def test_buying_something(self):
        self.add(quantity=2)
        number = self.checkout().json()["number"]
        self.assertEqual(self.stock(), 3)
        order = self.pay(number).json()
        self.assertEqual((order["status"], order["total"]), ("paid", "21.00"))
        self.assertEqual(self.client.get("/api/cart").json()["count"], 0)
        self.assertEqual(len(self.client.get("/api/orders").json()), 1)
        self.assertEqual(self.pay(number).status_code, 404)
        self.assertEqual(self.stock(), 3)

    def test_history_keeps_the_price_paid(self):
        self.add()
        number = self.checkout().json()["number"]
        self.product.price, self.product.name = 99, "Renamed"
        self.product.save(update_fields=["price", "name"])
        item = self.client.get(f"/api/orders/{number}").json()["items"][0]
        self.assertEqual((item["price"], item["name"]), ("10.00", "Red Book"))

    def test_needs_sign_in_items_and_an_address(self):
        self.assertEqual(self.checkout().status_code, 400)
        self.add()
        self.assertIn("city", self.checkout(city="").json())
        self.client.logout()
        self.assertEqual(self.checkout().status_code, 403)
        self.assertEqual(Order.objects.count(), 0)

    def test_nothing_changes_when_one_item_is_short(self):
        other = self.make_product("Rare", stock=1)
        self.add()
        self.add(other)
        type(other).objects.filter(pk=other.pk).update(stock=0)
        self.assertEqual(self.checkout().status_code, 400)
        self.assertEqual((self.stock(), Order.objects.count()), (5, 0))

    def test_trying_again_releases_the_first_attempt(self):
        self.add(quantity=5)
        self.checkout()
        self.assertEqual(self.checkout().status_code, 201)
        self.assertEqual(self.stock(), 0)
        self.assertEqual(Order.objects.filter(status="cancelled").count(), 1)

    def test_items_added_after_checkout_stay_in_the_cart(self):
        self.add(quantity=2)
        number = self.checkout().json()["number"]
        self.add()
        self.pay(number)
        self.assertEqual(self.client.get("/api/cart").json()["count"], 1)

    def test_orders_are_private(self):
        self.add()
        number = self.checkout().json()["number"]
        self.sign_in(User.objects.create_user("eve@example.test", "x"))
        self.assertEqual(self.client.get(f"/api/orders/{number}").status_code, 404)
        self.assertEqual(self.pay(number).status_code, 404)

    def test_abandoned_orders_are_released(self):
        self.add(quantity=2)
        self.checkout()
        with patch("sys.stdout"):
            call_command("release_unpaid_orders")
            self.assertEqual(self.stock(), 3)
            Order.objects.update(created_at=timezone.now() - timedelta(hours=1))
            call_command("release_unpaid_orders")
        self.assertEqual(self.stock(), 5)


SECRET = "whsec_test"


@override_settings(
    DEMO_PAYMENTS=False, STRIPE_SECRET_KEY="sk_test_x", STRIPE_WEBHOOK_SECRET=SECRET
)
class StripeCheckoutTests(CheckoutTestCase):
    def setUp(self):
        super().setUp()
        self.stripe = MagicMock()
        self.stripe.create.return_value = SimpleNamespace(id="cs_1", url="https://stripe.test/1")
        self.enterContext(patch.object(checkout, "stripe_sessions", return_value=self.stripe))

    def start(self, quantity=1):
        self.add(quantity=quantity)
        return self.checkout().json()["number"]

    def webhook(self, kind, number, payment_status="paid", secret=SECRET):
        session = {
            "id": "cs_1", "object": "checkout.session",
            "client_reference_id": number, "payment_status": payment_status,
        }
        body = json.dumps(
            {"id": "evt_1", "object": "event", "type": kind, "data": {"object": session}}
        )
        now = int(time.time())
        signature = hmac.new(secret.encode(), f"{now}.{body}".encode(), hashlib.sha256).hexdigest()
        return self.client.post(
            "/api/stripe/webhook",
            body,
            content_type="application/json",
            HTTP_STRIPE_SIGNATURE=f"t={now},v1={signature}",
        ).status_code

    def test_stripe_is_asked_for_the_order_total(self):
        self.product.price = "19.99"
        self.product.save()
        number = self.start(quantity=3)
        params = self.stripe.create.call_args.kwargs["params"]
        charged = sum(
            line["quantity"] * line["price_data"]["unit_amount"] for line in params["line_items"]
        )
        self.assertEqual(charged, int(Order.objects.get(number=number).total * 100))

    def test_webhook_marks_paid_once(self):
        number = self.start(quantity=2)
        for _ in range(2):
            self.assertEqual(self.webhook("checkout.session.completed", number), 200)
        self.assertEqual(Order.objects.get().status, "paid")
        self.assertEqual(self.stock(), 3)

    def test_forged_and_unpaid_webhooks_are_ignored(self):
        number = self.start()
        self.assertEqual(
            self.webhook("checkout.session.completed", number, secret="whsec_wrong"), 400
        )
        self.webhook("checkout.session.completed", number, payment_status="unpaid")
        self.assertEqual(Order.objects.get().status, "pending")

    def test_expired_payment_returns_stock_once(self):
        number = self.start(quantity=2)
        for _ in range(2):
            self.webhook("checkout.session.expired", number)
        self.assertEqual((Order.objects.get().status, self.stock()), ("cancelled", 5))

    def test_late_payment_takes_the_stock_again(self):
        number = self.start(quantity=2)
        self.webhook("checkout.session.expired", number)
        self.webhook("checkout.session.completed", number)
        self.assertEqual((Order.objects.get().status, self.stock()), ("paid", 3))

    def test_returning_shopper_is_checked_with_stripe(self):
        number = self.start()
        url = f"/api/orders/{number}/refresh"
        self.stripe.retrieve.return_value = SimpleNamespace(payment_status="unpaid", status="open")
        self.assertEqual(self.client.post(url).json()["status"], "pending")
        self.stripe.retrieve.return_value = SimpleNamespace(payment_status="paid", status="complete")
        self.assertEqual(self.client.post(url).json()["status"], "paid")

    def test_stripe_failure_returns_stock(self):
        self.stripe.create.side_effect = stripe.APIConnectionError("down")
        self.add(quantity=2)
        with self.assertLogs("store.checkout", "ERROR"):
            self.assertEqual(self.checkout().status_code, 502)
        self.assertEqual((self.stock(), Order.objects.get().status), (5, "cancelled"))

    def test_demo_payment_is_off(self):
        number = self.start()
        self.assertEqual(self.client.post(f"/api/orders/{number}/demo-payment").status_code, 404)

    @override_settings(STRIPE_SECRET_KEY="")
    def test_no_free_orders_when_payments_are_not_set_up(self):
        self.add()
        self.assertEqual(self.checkout().status_code, 502)
        self.assertEqual(Order.objects.count(), 0)
