from datetime import timedelta

from django.test import override_settings
from django.utils import timezone

from accounts.models import User
from store.models import Order, Shop

from .base import OperationsTestCase


class OverviewTests(OperationsTestCase):
    def owned(self, slug, **extra):
        owner = User.objects.create_user(f"{slug}@example.test", "x")
        return self.make_shop(slug, owner=owner, **extra)

    @override_settings(PLAN_PRICE="19.00", DEMO_PAYMENTS=False)
    def test_numbers(self):
        now = timezone.now()
        old = now - timedelta(days=45)
        self.owned("one", plan="active", created_at=old)
        self.owned("two", plan="active", created_at=old)
        self.owned("due", plan="past_due", created_at=old, accepts_pay_on_delivery=True)
        self.owned("soon", trial_ends_at=now + timedelta(days=2), is_published=False)
        self.owned("over", trial_ends_at=now - timedelta(days=2))
        self.make_shop("ours", plan="complimentary")
        data = self.staff.get("/api/admin/overview").json()
        self.assertEqual(data["shops"], 7)
        self.assertEqual(
            data["plans"],
            {"active": 2, "trialing": 2, "trial_ended": 1, "past_due": 1, "cancelled": 0, "complimentary": 1},
        )
        self.assertEqual((data["monthly_income"], data["unpaid_income"]), ("38.00", "19.00"))
        self.assertEqual((data["new_shops"], data["new_shops_before"]), (4, 3))
        self.assertEqual([s["name"] for s in data["trials_ending"]], ["soon shop"])
        self.assertEqual([s["name"] for s in data["failed_payments"]], ["due shop"])
        # Only the first shop has a product, and it can't be paid.
        self.assertEqual(
            [(s["step"], s["reached"], s["stopped_here"]) for s in data["setup"]],
            [("created", 6, 5), ("products", 1, 1), ("payments", 0, 0), ("published", 0, 0), ("first_order", 0, 0)],
        )

    def test_works_without_any_shop(self):
        self.product.delete()
        Shop.objects.all().delete()
        self.assertEqual(self.staff.get("/api/admin/overview").json()["monthly_income"], "0.00")


class ShopTests(OperationsTestCase):
    def found(self, **params):
        results = self.staff.get("/api/admin/shops", params).json()["results"]
        return [shop["slug"] for shop in results]

    def test_search_and_filters(self):
        self.make_shop("bakery", plan="active", is_published=False)
        self.assertEqual(self.found(), ["bakery", "test"])
        self.assertEqual(self.found(query="ADA@example"), ["test"])
        self.assertEqual(self.found(query="bake"), ["bakery"])
        self.assertEqual(self.found(plan="active"), ["bakery"])
        self.assertEqual(self.found(state="unpublished"), ["bakery"])
        self.act("suspend", {"ground": "terms", "reason": "x"})
        self.assertEqual(self.found(state="suspended"), ["test"])
        self.assertEqual(self.found(state="published"), [])
        self.assertEqual(self.found(plan="nonsense", state="nonsense"), ["bakery", "test"])

    def order(self, status="paid", total=10, days_ago=0, **extra):
        order = Order.objects.create(
            shop=self.shop, status=status, total=total, subtotal=total, tax=0, currency="EUR", **extra
        )
        Order.objects.filter(pk=order.pk).update(created_at=timezone.now() - timedelta(days=days_ago))

    def test_figures_and_problems(self):
        now = timezone.now()
        self.order(paid_at=now)
        self.order(paid_at=now, refunded_at=now)
        self.order("pending")
        self.order("cancelled")
        self.order("shipped", days_ago=40, paid_at=now)
        shop = self.staff.get(f"/api/admin/shops/{self.shop.pk}").json()
        figures = shop["figures"]
        self.assertEqual((figures["orders"], figures["recent_orders"], figures["recent_revenue"]), (3, 1, "10.00"))
        self.assertEqual(shop["problems"], [])

        self.order("confirmed", days_ago=6)
        self.set_shop(contact_email="", is_published=False, stripe_account_id="acct_1", plan="past_due")
        self.product.is_active = False
        self.product.save()
        shop = self.staff.get(f"/api/admin/shops/{self.shop.pk}").json()
        self.assertEqual(
            shop["problems"],
            ["past_due", "no_products", "stripe_unfinished", "unpublished", "slow_to_ship", "no_contact"],
        )
