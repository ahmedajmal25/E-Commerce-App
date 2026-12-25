from datetime import timedelta
from decimal import Decimal

from django.utils import timezone

from store.models import Order

from .test_aftersales import AftersalesTestCase

URL = "/api/manage/cross-border"


class CrossBorderTests(AftersalesTestCase):
    def sold(self, total, country="FR", **extra):
        Order.objects.create(
            shop=self.shop, number=f"X-{Order.objects.count()}", status="paid",
            paid_at=timezone.now(), total=total, tax=0, subtotal=total, country=country,
            currency="EUR", email="a@example.test", full_name="A", **extra,
        )  # fmt: skip

    def warning(self):
        return self.owner.get(URL).json()["warning"]

    def test_warns_near_and_over_the_threshold(self):
        self.sold(7999)
        self.sold(50_000, country="DE")  # At home.
        self.sold(50_000, pickup=True)
        self.sold(50_000, country="CH")  # Outside the EU.
        self.assertIsNone(self.warning())
        self.sold(1)
        self.assertEqual(self.warning()["over"], False)
        self.sold(Decimal("2000.01"))
        self.assertEqual(self.warning()["over"], True)

    def test_last_year_still_counts(self):
        self.sold(10_001)
        Order.objects.update(created_at=timezone.now() - timedelta(days=365))
        self.assertEqual(self.warning()["over"], True)

    def test_only_for_the_shop_itself(self):
        self.assertIn(self.new_client().get(URL).status_code, [401, 403])
