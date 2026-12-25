from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import stripe
from django.core import mail
from django.db import DatabaseError, connection, transaction
from django.test import override_settings
from django.utils import timezone

from operations import actions
from operations.models import LogEntry, LogError
from store.models import Shop, StockAlert
from store import jobs
from store.tests.base import ADDRESS

from .base import OperationsTestCase

WHY = {"ground": "terms", "reason": "You sell things that aren't yours."}


class TrialTests(OperationsTestCase):
    def test_extend_twice_with_the_same_day(self):
        self.set_shop(trial_ends_at=timezone.now() - timedelta(days=1), trial_reminder_sent=True)
        for _ in range(2):
            shop = self.act("trial", {"last_day": self.day(20)}).json()
        self.assertEqual((shop["plan"], shop["plan_is_current"]), ("trialing", True))
        self.assertEqual(shop["trial_ends_at"][:10], self.day(20).isoformat())
        self.assertEqual(LogEntry.objects.count(), 1)
        self.shop.refresh_from_db()
        self.assertFalse(self.shop.trial_reminder_sent)

    def test_days_that_make_no_sense(self):
        for value in [self.day(-1), self.day(400), "soon", None]:
            self.assertEqual(self.act("trial", {"last_day": value}).status_code, 400)
        self.assertFalse(LogEntry.objects.exists())

    def test_not_for_paying_shops(self):
        self.set_shop(plan="active")
        self.assertEqual(self.act("trial", {"last_day": self.day(5)}).status_code, 400)

    def test_ends_a_complimentary_plan(self):
        self.set_shop(plan="complimentary")
        self.assertEqual(self.act("trial", {"last_day": self.day(5)}).json()["plan"], "trialing")


class ComplimentaryTests(OperationsTestCase):
    def test_logged_once(self):
        self.act("complimentary")
        self.assertEqual(self.act("complimentary").json()["plan"], "complimentary")
        self.assertEqual(LogEntry.objects.count(), 1)

    def cancel_with(self, **behaviour):
        self.set_shop(plan="active", stripe_subscription_id="sub_1")
        client = MagicMock()
        client.v1.subscriptions.cancel.configure_mock(**behaviour)
        with patch.object(actions, "stripe_client", return_value=client):
            return self.act("complimentary"), client.v1.subscriptions.cancel

    def test_stops_the_subscription(self):
        answer, cancel = self.cancel_with(return_value=SimpleNamespace())
        cancel.assert_called_once_with("sub_1")
        self.assertEqual(answer.json()["plan"], "complimentary")

    def test_a_subscription_that_is_already_gone(self):
        gone = stripe.InvalidRequestError("x", "id", code="resource_missing")
        self.assertEqual(self.cancel_with(side_effect=gone)[0].json()["plan"], "complimentary")

    def test_nothing_changes_when_stripe_is_down(self):
        answer, _ = self.cancel_with(side_effect=stripe.APIConnectionError("x"))
        self.assertEqual(answer.status_code, 502)
        self.assertEqual(Shop.objects.get(pk=self.shop.pk).plan, "active")
        self.assertFalse(LogEntry.objects.exists())

    @override_settings(DEMO_PAYMENTS=False, STRIPE_SECRET_KEY="sk_test_x")
    def test_customers_never_pay_the_platform_for_someone_elses_shop(self):
        self.act("complimentary")
        self.assertEqual(Shop.objects.get(pk=self.shop.pk).payment_methods, [])
        self.set_shop(owner=None)
        self.assertEqual(self.shop.payment_methods, ["card"])
        self.set_shop(owner=self.boss)
        self.assertEqual(Shop.objects.get(pk=self.shop.pk).payment_methods, ["card"])


class SuspensionTests(OperationsTestCase):
    def test_closes_the_shop_and_tells_the_owner_why(self):
        self.set_shop(language="de")
        self.add()
        for _ in range(2):
            shop = self.act("suspend", WHY).json()
        self.assertEqual(shop["suspension"]["reason"], WHY["reason"])
        self.assertIn("suspended", shop["problems"])
        self.assertEqual((LogEntry.objects.count(), len(mail.outbox)), (1, 1))
        self.assertEqual(mail.outbox[0].to, [self.user.email])
        self.assertIn(WHY["reason"], mail.outbox[0].body)
        self.assertIn("Dashboard", mail.outbox[0].body)

        closed = self.client.get("/api/shop").json()
        self.assertEqual((closed["is_open"], closed["is_suspended"]), (False, True))
        self.assertNotIn(WHY["reason"], str(closed))
        self.assertEqual(self.client.get("/api/products").status_code, 404)
        self.assertEqual(self.client.post("/api/checkout", ADDRESS, format="json").status_code, 404)

        # The owner sees why, and can't publish their way out of it.
        mine = self.owner.get("/api/manage/shop").json()
        self.assertEqual(mine["suspension"]["reason"], WHY["reason"])
        self.owner.post("/api/manage/shop/publish", {"published": True}, format="json")
        self.assertFalse(self.client.get("/api/shop").json()["is_open"])

    def test_reopening(self):
        self.assertEqual(self.act("reopen").status_code, 200)
        self.assertEqual((LogEntry.objects.count(), len(mail.outbox)), (0, 0))
        self.act("suspend", WHY)
        for _ in range(2):
            self.assertIsNone(self.act("reopen").json()["suspension"])
        self.assertTrue(self.client.get("/api/shop").json()["is_open"])
        self.assertEqual([e.action for e in LogEntry.objects.all()], ["reopened", "suspended"])
        self.assertEqual(len(mail.outbox), 2)

    def test_needs_a_reason(self):
        for data in [{}, {"ground": "terms", "reason": " "}, {"ground": "mood", "reason": "x"}]:
            self.assertEqual(self.act("suspend", data).status_code, 400)

    def test_customers_can_still_open_their_order_and_no_alerts_go_out(self):
        self.set_shop(accepts_pay_on_delivery=True)
        self.add()
        order = self.client.post(
            "/api/checkout", {**ADDRESS, "payment_method": "delivery"}, format="json"
        ).json()
        StockAlert.objects.create(product=self.product, email="a@b.test")
        self.act("suspend", WHY)
        self.assertEqual(self.client.get(f"/api/orders/{order['number']}").status_code, 200)
        jobs.send_stock_alerts()
        self.assertEqual(StockAlert.objects.count(), 1)

    def test_an_owner_cannot_lift_it_through_the_settings(self):
        self.act("suspend", WHY)
        self.owner.patch("/api/manage/shop", {"suspension": None}, format="json")
        self.assertFalse(self.client.get("/api/shop").json()["is_open"])


class LogTests(OperationsTestCase):
    def setUp(self):
        super().setUp()
        self.act("complimentary")
        self.entry = LogEntry.objects.get()

    def test_says_who_did_what(self):
        entry = self.staff.get("/api/admin/log").json()["results"][0]
        self.assertEqual(
            (entry["staff_email"], entry["shop_name"], entry["action"], entry["details"]),
            ("boss@example.test", "test shop", "made_complimentary", {"plan": "trialing"}),
        )

    def test_cannot_be_changed_from_code(self):
        self.entry.staff_email = "someone@else.test"
        for change in [
            self.entry.save,
            self.entry.delete,
            LogEntry.objects.all().delete,
            lambda: LogEntry.objects.update(details={}),
        ]:
            self.assertRaises(LogError, change)

    def test_cannot_be_changed_in_the_database(self):
        for statement in [
            "UPDATE operations_logentry SET staff_email = 'x'",
            "DELETE FROM operations_logentry",
        ]:
            with self.assertRaises(DatabaseError), transaction.atomic():
                with connection.cursor() as cursor:
                    cursor.execute(statement)
        self.assertEqual(LogEntry.objects.get().staff_email, "boss@example.test")

    def test_survives_the_shop(self):
        self.shop.products.all().delete()
        self.shop.delete()
        self.assertEqual(LogEntry.objects.get().shop_name, "test shop")
