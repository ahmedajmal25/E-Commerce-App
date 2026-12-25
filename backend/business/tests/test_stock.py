from datetime import datetime, timezone
from unittest.mock import patch

from django.core import mail

from business.jobs import send_low_stock_emails
from business.models import StockChange, StockSettings

from .base import BusinessTestCase, new_id


class StockTests(BusinessTestCase):
    def entry(self, reason, client=None, request_id=None, product=None, **line):
        data = {
            "request_id": request_id or new_id(),
            "reason": reason,
            "items": [{"product": (product or self.product).pk, **line}],
        }
        return self.post("stock", data, client)

    def test_every_change_has_a_reason_and_a_name(self):
        order = self.buy(quantity=2)
        self.post(f"orders/{order.number}/cancel")
        key = new_id()
        self.entry("delivery", request_id=key, change=10)
        self.entry("delivery", request_id=key, change=10)
        self.entry("count", self.as_user(self.helper), stock=7)
        self.owner.patch(f"/api/manage/products/{self.product.pk}", {"stock": 6}, format="json")
        self.assertEqual(self.stock(), 6)
        changes = [(c.reason, c.change, c.stock_after) for c in StockChange.objects.order_by("pk")]
        self.assertEqual(
            changes,
            [("sale", -2, 3), ("cancelled", 2, 5), ("delivery", 10, 15), ("count", -8, 7), ("correction", -1, 6)],
        )
        history = self.get("stock/history").json()
        self.assertEqual(history["count"], 5)
        self.assertEqual(history["results"][1]["by"], self.helper.display_name)

    def test_another_shops_stock(self):
        _shop, other, _product = self.other_shop()
        self.assertEqual(self.entry("delivery", other, change=1).status_code, 400)
        self.assertEqual(self.get("stock/history", other).json()["count"], 0)
        self.assertEqual(self.stock(), 5)

    def test_one_email_a_day(self):
        def at(day, hour):
            moment = datetime(2030, 1, day, hour, tzinfo=timezone.utc)
            with patch("django.utils.timezone.now", return_value=moment):
                send_low_stock_emails()

        self.set_shop(plan="active")
        self.make_product("Blue Book", stock=0)
        at(1, 3)  # Too early.
        self.assertEqual(len(mail.outbox), 0)
        at(1, 9)
        at(1, 10)
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("Blue Book", mail.outbox[0].body)
        self.assertIn("Red Book", mail.outbox[0].body)
        at(2, 9)  # Nothing new.
        self.assertEqual(len(mail.outbox), 1)
        self.make_product("Green Book", stock=1)
        at(3, 9)
        self.assertEqual(len(mail.outbox), 2)
        StockSettings.objects.update(low_stock_email=False)
        self.make_product("Grey Book", stock=1)
        at(4, 9)
        self.assertEqual(len(mail.outbox), 2)
