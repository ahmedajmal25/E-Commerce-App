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

from rest_framework.exceptions import APIException

from accounts.models import User
from store import checkout
from store.models import DiscountCode, Order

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

    def test_needs_items_and_an_address(self):
        self.assertEqual(self.checkout().status_code, 400)
        self.add()
        self.assertIn("city", self.checkout(city="").json())
        self.assertEqual(Order.objects.count(), 0)

    def test_phone_number_is_optional_but_checked(self):
        self.add()
        for phone in ["call me", "123", "+49 30 <b>123456"]:
            self.assertIn("phone", self.checkout(phone=phone).json(), phone)
        number = self.checkout(phone=" +49 (0)30 / 123-456 ").json()["number"]
        self.assertEqual(self.client.get(f"/api/orders/{number}").json()["phone"], "+49 (0)30 / 123-456")
        self.assertEqual(self.checkout(phone="").status_code, 201)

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
            call_command("run_jobs")
            self.assertEqual(self.stock(), 3)
            Order.objects.update(created_at=timezone.now() - timedelta(hours=1))
            call_command("run_jobs")
        self.assertEqual(self.stock(), 5)


SECRET = "whsec_test"


@override_settings(
    DEMO_PAYMENTS=False, STRIPE_SECRET_KEY="sk_test_x", STRIPE_WEBHOOK_SECRET=SECRET
)
class StripeCheckoutTests(CheckoutTestCase):
    def setUp(self):
        super().setUp()
        self.set_shop(stripe_account_id="acct_1", stripe_ready=True)
        self.client_mock = MagicMock()
        self.stripe = self.client_mock.v1.checkout.sessions
        self.stripe.create.return_value = SimpleNamespace(id="cs_1", url="https://stripe.test/1")
        self.enterContext(patch.object(checkout, "stripe_client", return_value=self.client_mock))

    def start(self, quantity=1):
        self.add(quantity=quantity)
        return self.checkout().json()["number"]

    def webhook(self, kind, number, payment_status="paid", secret=SECRET, account="acct_1", **extra):
        session = {
            "id": "cs_1", "object": "checkout.session",
            "client_reference_id": number, "payment_status": payment_status, "payment_intent": "pi_1", **extra,
        }
        body = json.dumps(
            {"id": "evt_1", "object": "event", "type": kind, "account": account, "data": {"object": session}}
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

    def test_another_shops_stripe_account_cannot_mark_this_order_paid(self):
        number = self.start()
        self.assertEqual(self.webhook("checkout.session.completed", number, account="acct_2"), 200)
        self.assertEqual(Order.objects.get().status, "pending")

    def test_money_goes_to_the_shops_own_account(self):
        self.start()
        options = self.stripe.create.call_args.kwargs["options"]
        self.assertEqual(options["stripe_account"], "acct_1")

    def test_discount_and_shipping_add_up_at_stripe(self):
        self.set_shop(shipping_fee="4.90")
        DiscountCode.objects.create(shop=self.shop, code="TEN", kind="percent", value=10)
        self.product.price = "19.99"
        self.product.save()
        self.add(quantity=3)
        self.client.post("/api/cart/discount", {"code": "ten"}, format="json")
        self.checkout()
        params = self.stripe.create.call_args.kwargs["params"]
        lines = sum(i["quantity"] * i["price_data"]["unit_amount"] for i in params["line_items"])
        off = self.client_mock.v1.coupons.create.call_args.kwargs["params"]["amount_off"]
        order = Order.objects.get()
        self.assertEqual(lines - off, int(order.total * 100))
        # 59.97 - 6.00 + 4.90 shipping = 58.87, plus 5% tax
        self.assertEqual(str(order.total), "61.81")

    def test_cancelling_refunds_first(self):
        number = self.start(quantity=2)
        self.webhook("checkout.session.completed", number)
        refunds = self.client_mock.v1.refunds
        refunds.create.side_effect = stripe.APIConnectionError("down")
        with self.assertLogs("store.checkout", "ERROR"), self.assertRaises(APIException):
            checkout.cancel(Order.objects.get())
        self.assertEqual((Order.objects.get().status, self.stock()), ("paid", 3))
        refunds.create.side_effect = None
        checkout.cancel(Order.objects.get())
        self.assertEqual(refunds.create.call_args.kwargs["params"], {"payment_intent": "pi_1"})
        self.assertEqual((Order.objects.get().status, self.stock()), ("cancelled", 5))

    def test_refund_made_in_stripes_dashboard(self):
        number = self.start()
        self.webhook("checkout.session.completed", number)
        self.webhook("charge.refunded", number, refunded=True, account="acct_2")
        self.webhook("charge.refunded", number, refunded=False)  # Only part of it.
        self.assertIsNone(Order.objects.get().refunded_at)
        self.webhook("charge.refunded", number, refunded=True)
        checkout.cancel(Order.objects.get())
        self.client_mock.v1.refunds.create.assert_not_called()
        self.assertEqual((Order.objects.get().status, self.stock()), ("cancelled", 5))

    def test_refund_stripe_already_made_but_did_not_tell_us_about(self):
        self.webhook("checkout.session.completed", self.start())
        self.client_mock.v1.refunds.create.side_effect = stripe.InvalidRequestError(
            "Already refunded", None, code="charge_already_refunded"
        )
        checkout.cancel(Order.objects.get())
        self.assertEqual(Order.objects.get().status, "cancelled")

    def test_shop_disconnects_stripe(self):
        number = self.start()
        Order.objects.update(created_at=timezone.now() - timedelta(hours=1))
        self.assertEqual(self.webhook("account.application.deauthorized", number), 200)
        self.shop.refresh_from_db()
        self.assertEqual((self.shop.stripe_account_id, self.shop.payment_methods), ("", []))
        self.stripe.retrieve.side_effect = stripe.PermissionError("No access")
        with self.assertLogs("store.checkout", "WARNING"):
            call_command("run_jobs")
        self.assertEqual((Order.objects.get().status, self.stock()), ("cancelled", 5))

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
        self.stripe.retrieve.return_value = SimpleNamespace(
            payment_status="paid", status="complete", payment_intent="pi_1"
        )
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
        self.assertEqual(self.checkout().status_code, 400)
        self.assertEqual(Order.objects.count(), 0)
