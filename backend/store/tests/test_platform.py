"""Many shops: opening one, running it, and keeping them apart."""

import io
import shutil
import tempfile
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from PIL import Image

from accounts.models import User
from store import billing, jobs
from store.models import Category, Order, Review, Shop

from .base import ADDRESS, StoreTestCase

MEDIA = tempfile.mkdtemp()


def picture(name="p.png"):
    file = io.BytesIO()
    Image.new("RGB", (4, 4)).save(file, "PNG")
    return SimpleUploadedFile(name, file.getvalue(), content_type="image/png")


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="", MEDIA_ROOT=MEDIA)
class PlatformTestCase(StoreTestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        super().setUp()
        self.set_shop(owner=self.user)
        self.owner = self.new_client(shop="")  # The dashboard is on the main address.
        self.owner.force_login(self.user)

    def get(self, path):
        return self.owner.get(f"/api/manage/{path}")

    def post(self, path, data=None):
        return self.owner.post(f"/api/manage/{path}", data or {}, format="json")

    def patch(self, path, data):
        return self.owner.patch(f"/api/manage/{path}", data, format="json")


class OpeningTests(PlatformTestCase):
    def setUp(self):
        super().setUp()
        self.newcomer = User.objects.create_user("new@example.test", "x")
        self.owner.force_login(self.newcomer)

    def test_from_nothing_to_open(self):
        self.assertEqual(self.get("shop").status_code, 404)
        shop = self.post("shop", {"name": "Bean  Bar", "slug": "bean-bar"}).json()
        self.assertEqual((shop["name"], shop["plan"], shop["is_published"]), ("Bean Bar", "trialing", False))
        self.assertEqual(shop["url"], "http://bean-bar.localhost:3000")
        self.assertEqual(self.post("shop", {"name": "Two", "slug": "two"}).status_code, 400)

        self.assertEqual(self.post("shop/publish", {"published": True}).status_code, 400)
        file = SimpleUploadedFile("p.csv", b"sku,name,category,price\nA,Beans,Coffee,9\nB,Bad,Coffee,?")
        preview = self.owner.post("/api/list", {"file": file}).json()
        self.assertEqual((preview["to_add"], preview["problem_count"]), (1, 1))
        self.assertEqual(self.get("products").json()["count"], 0)
        added = self.post("import/confirm").json()
        self.assertEqual(added, {"added": 1, "updated": 0, "hidden": 0})
        self.assertEqual(self.post("import/confirm").status_code, 400)

        visitor = self.new_client("bean-bar")
        self.assertFalse(visitor.get("/api/shop").json()["is_open"])
        self.assertEqual(visitor.get("/api/products").status_code, 404)
        token = self.post("shop/preview").json()["url"].split("preview=")[1]
        self.assertEqual(visitor.get("/api/products", HTTP_X_SHOP_PREVIEW=token).status_code, 200)
        other = self.new_client("test")
        self.set_shop(is_published=False)
        self.assertEqual(other.get("/api/products", HTTP_X_SHOP_PREVIEW=token).status_code, 404)

        self.assertIn("email", self.post("shop/publish", {"published": True}).json()["detail"])
        self.newcomer.confirm_email()
        self.assertTrue(self.post("shop/publish", {"published": True}).json()["is_published"])
        self.assertEqual(visitor.get("/api/products").json()["count"], 1)

    def test_addresses(self):
        for slug in ["www", "ab", "-ab", "a--b", "Caps", "a.b", "test", "x" * 41, ""]:
            with self.subTest(slug):
                self.assertFalse(self.get(f"shop/address?slug={slug}").json()["available"])
                self.assertEqual(self.post("shop", {"name": "X", "slug": slug}).status_code, 400)
        self.assertTrue(self.get("shop/address?slug=bean-bar").json()["available"])

    @override_settings(FRONTEND_URL="https://example.com", SHOP_HOSTS={"corner": "corner.example.org"})
    def test_a_shop_can_have_an_address_of_its_own(self):
        self.assertEqual(Shop(slug="corner").url, "https://corner.example.org")
        self.assertEqual(Shop(slug="other").url, "https://other.example.com")

    def test_plan_cannot_be_given_to_yourself(self):
        data = {"name": "X", "slug": "xyz", "plan": "complimentary", "stripe_ready": True, "is_published": True}
        shop = self.post("shop", data).json()
        self.assertEqual((shop["plan"], shop["stripe_ready"], shop["is_published"]), ("trialing", False, False))


class RunningTests(PlatformTestCase):
    def test_theme(self):
        self.assertEqual(self.patch("shop", {"theme": "showcase"}).json()["theme"], "showcase")
        self.assertEqual(self.client.get("/api/shop").json()["theme"], "showcase")
        self.assertEqual(self.patch("shop", {"theme": "neon"}).status_code, 400)

    def buy(self, **extra):
        self.add(quantity=2)
        return self.client.post("/api/checkout", {**ADDRESS, **extra}, format="json").json()["number"]

    def test_another_owner_can_touch_nothing(self):
        number = self.buy()
        review = Review.objects.create(product=self.product, user=self.user, rating=5, content="x")
        rival = User.objects.create_user("rival@example.test", "x")
        rival_shop = self.make_shop("rival", owner=rival)
        category = Category.objects.create(shop=rival_shop, name="Mine")
        self.owner.force_login(rival)
        self.assertEqual(self.get("products").json()["count"], 0)
        for path in [f"products/{self.product.pk}", f"orders/{number}"]:
            self.assertEqual(self.get(path).status_code, 404)
        for path in [f"products/{self.product.pk}", f"categories/{self.category.pk}"]:
            self.assertEqual(self.patch(path, {"name": "Stolen"}).status_code, 404)
        self.assertEqual(self.patch(f"reviews/{review.pk}", {"is_hidden": True}).status_code, 404)
        self.assertEqual(self.post(f"orders/{number}/cancel").status_code, 404)
        new = {"sku": "N", "name": "N", "price": 1, "category": self.category.pk}
        self.assertEqual(self.post("products", new).status_code, 400)
        self.assertEqual(self.post("products", {**new, "category": category.pk}).status_code, 201)

    def test_customers_and_guests_have_no_dashboard(self):
        self.owner.force_login(User.objects.create_user("c@example.test", "x"))
        self.assertEqual(self.get("orders").status_code, 404)
        self.owner.logout()
        self.assertEqual(self.get("orders").status_code, 403)

    def test_products(self):
        data = {"sku": "N", "name": "Lamp", "price": "9.00", "stock": 1, "category": self.category.pk}
        made = self.owner.post("/api/manage/products", {**data, "image": picture()}).json()
        self.assertTrue(made["picture"].startswith("/media/products/"))
        url = f"products/{made['id']}"
        self.assertEqual(self.post("products", data).status_code, 400)
        self.assertIn("compare_at_price", self.patch(url, {"compare_at_price": "5.00"}).json())
        self.assertIn("price", self.patch(url, {"price": "0"}).json())
        self.assertIn("option", self.patch(url, {"group": "lamp"}).json())
        fake = SimpleUploadedFile("x.png", b"<svg onload=alert(1)>", content_type="image/png")
        self.assertEqual(self.owner.patch(f"/api/manage/{url}", {"image": fake}).status_code, 400)
        with override_settings(MAX_IMAGE_BYTES=10):
            bad = self.owner.patch(f"/api/manage/{url}", {"image": picture()})
            self.assertEqual(bad.status_code, 400)
        self.assertEqual(self.owner.delete(f"/api/manage/{url}").status_code, 204)
        self.assertEqual(self.owner.delete(f"/api/manage/categories/{self.category.pk}").status_code, 400)

    def test_order_from_new_to_delivered(self):
        self.set_shop(accepts_pay_on_delivery=True)
        number = self.buy(payment_method="delivery")
        self.assertEqual(self.post(f"orders/{number}/deliver").status_code, 400)
        with self.captureOnCommitCallbacks(execute=True):
            shipped = self.post(f"orders/{number}/ship", {"tracking_number": "T1"}).json()
        self.assertEqual((shipped["status"], shipped["tracking_number"]), ("shipped", "T1"))
        self.assertIn("T1", mail.outbox[0].body)
        self.assertEqual(self.post(f"orders/{number}/cancel").status_code, 400)
        self.assertIsNotNone(self.post(f"orders/{number}/deliver").json()["paid_at"])
        self.assertEqual(self.post(f"orders/{number}/explode").status_code, 404)

    def test_unfinished_payments_are_not_orders_yet(self):
        number = self.buy()
        self.assertEqual(self.get("orders").json()["count"], 0)
        self.assertEqual(self.get("overview").json()["current"]["orders"], 0)
        self.client.post(f"/api/orders/{number}/demo-payment")
        overview = self.get("overview?days=7").json()
        self.assertEqual(overview["current"], {"revenue": "21.00", "orders": 1})
        self.assertEqual((len(overview["series"]), overview["series"][-1]["revenue"]), (7, "21.00"))
        self.assertEqual(overview["best_sellers"][0]["sold"], 2)
        self.assertEqual(self.get("overview?days=x").json()["days"], 30)
        self.assertIn(number, self.get("export/orders").content.decode())
        self.assertIn("RED-BOOK", self.get("export/products").content.decode())
        self.assertEqual(self.patch("shop", {"currency": "USD"}).status_code, 400)

    def test_deleting_a_product_keeps_past_orders(self):
        number = self.buy()
        self.owner.delete(f"/api/manage/products/{self.product.pk}")
        self.client.post(f"/api/orders/{number}/demo-payment")
        item = self.client.get(f"/api/orders/{number}").json()["items"][0]
        self.assertEqual((item["name"], item["slug"]), ("Red Book", None))

    def test_discounts(self):
        data = {"code": "spring", "kind": "percent", "value": 20}
        self.assertEqual(self.post("discounts", data).json()["code"], "SPRING")
        self.assertEqual(self.post("discounts", data).status_code, 400)
        self.assertEqual(self.post("discounts", {**data, "code": "A", "value": 120}).status_code, 400)

    def test_reviews_can_be_answered_or_hidden_but_not_changed(self):
        review = Review.objects.create(product=self.product, user=self.user, rating=1, content="Bad")
        self.patch(f"reviews/{review.pk}", {"reply": "Sorry!", "rating": 5, "content": "Great"})
        shown = self.client.get("/api/products/red-book/reviews").json()[0]
        self.assertEqual((shown["rating"], shown["content"], shown["reply"]), (1, "Bad", "Sorry!"))
        self.patch(f"reviews/{review.pk}", {"is_hidden": True})
        self.assertEqual(self.client.get("/api/products/red-book/reviews").json(), [])
        self.assertEqual(self.client.get("/api/products/red-book").json()["rating"]["count"], 0)

    def test_carts_and_orders_stay_in_their_own_shop(self):
        other = self.make_shop("other")
        self.client.force_login(self.user)
        number = self.buy()
        elsewhere = self.new_client("other")
        elsewhere.force_login(self.user)
        self.assertEqual(elsewhere.get("/api/cart").json()["count"], 0)
        self.assertEqual(elsewhere.get(f"/api/orders/{number}").status_code, 404)
        self.assertEqual(other.orders.count(), 0)


class PlanTests(PlatformTestCase):
    def test_an_ended_trial_closes_checkout_but_not_the_shop(self):
        self.set_shop(trial_ends_at=timezone.now() - timedelta(minutes=1))
        self.assertEqual(self.client.get("/api/shop").json()["payment_methods"], [])
        self.add()
        self.assertEqual(self.client.post("/api/checkout", ADDRESS, format="json").status_code, 400)
        self.assertEqual(Order.objects.count(), 0)
        self.assertIn("/dashboard/billing", self.post("billing/subscribe").json()["url"])
        self.assertEqual(self.client.get("/api/shop").json()["payment_methods"], ["card"])
        self.assertEqual(self.post("billing/subscribe").status_code, 400)

    def test_trial_reminder_is_sent_once(self):
        jobs.send_trial_reminders()
        self.assertEqual(mail.outbox, [])
        self.set_shop(trial_ends_at=timezone.now() + timedelta(days=2))
        jobs.send_trial_reminders()
        jobs.send_trial_reminders()
        self.assertEqual(len(mail.outbox), 1)

    def sync(self, status, id="sub_1"):
        latest = SimpleNamespace(
            id=id, status=status, customer="cus_1", metadata=SimpleNamespace(shop=str(self.shop.pk))
        )
        client = MagicMock()
        client.v1.subscriptions.retrieve.return_value = latest
        with patch.object(billing, "stripe_client", return_value=client):
            billing.sync_subscription(latest)
        return Shop.objects.get(pk=self.shop.pk).plan

    def test_subscription_changes(self):
        self.assertEqual(self.sync("active"), "active")
        self.assertEqual(self.sync("incomplete"), "active")
        self.assertEqual(self.sync("past_due"), "past_due")
        self.assertEqual(self.sync("canceled"), "cancelled")
        self.assertEqual(self.sync("active", "sub_2"), "active")
        self.assertEqual(self.sync("canceled", "sub_1"), "active")

    @override_settings(DEMO_PAYMENTS=False, STRIPE_SECRET_KEY="sk_test_x")
    def test_cards_need_a_connected_account(self):
        self.assertEqual(self.client.get("/api/shop").json()["payment_methods"], [])
        client = MagicMock()
        client.v1.accounts.create.return_value = SimpleNamespace(id="acct_1")
        client.v1.account_links.create.return_value = SimpleNamespace(url="https://stripe.test")
        client.v1.accounts.retrieve.return_value = SimpleNamespace(id="acct_1", charges_enabled=True)
        with patch.object(billing, "stripe_client", return_value=client):
            for _ in range(2):
                self.assertEqual(self.post("payments/connect").json()["url"], "https://stripe.test")
            self.assertTrue(self.post("payments/refresh").json()["stripe_ready"])
        client.v1.accounts.create.assert_called_once()
        self.assertEqual(self.client.get("/api/shop").json()["payment_methods"], ["card"])


class AdminTests(PlatformTestCase):
    def test_pages_load(self):
        admin = self.new_client(shop="")
        admin.force_login(User.objects.create_superuser("boss@example.test", "x"))
        for page in ["shop", "category", "product", "review", "order", "discountcode"]:
            self.assertEqual(admin.get(f"/admin/store/{page}/").status_code, 200)
        self.assertEqual(admin.get(f"/admin/store/shop/{self.shop.pk}/change/").status_code, 200)
        self.assertEqual(self.owner.get("/admin/store/shop/").status_code, 302)

    def test_main_address_works_without_a_shop(self):
        client = self.new_client(shop="")
        self.assertIsNone(client.get("/api/auth/me").json()["user"])
        self.assertEqual(client.get("/api/platform").json()["name"], "ShopMind")
        self.assertEqual(client.get("/api/products").status_code, 404)
        client.post("/api/auth/password-reset", {"email": self.user.email}, format="json")
        self.assertIn("http://localhost:3000/reset-password#", mail.outbox[0].body)
