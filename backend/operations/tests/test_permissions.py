"""The platform admin must not exist for anyone but staff."""

from django.urls import URLPattern

from accounts.models import User
from operations import urls
from operations.models import HelpRequest, LogEntry, ShopReport
from operations.views.staff import StaffView

from .base import OperationsTestCase

STAFF_PATHS = [
    str(entry.pattern).replace("<int:pk>", "{pk}")
    for entry in urls.urlpatterns
    if isinstance(entry, URLPattern) and str(entry.pattern).startswith("admin/")
]


class PermissionTests(OperationsTestCase):
    def assert_hidden(self, client):
        missing = client.get("/api/no-such-page")
        self.assertEqual(missing.status_code, 404)
        for path in STAFF_PATHS:
            for method in ("get", "post", "patch", "put", "delete", "options"):
                with self.subTest(path=path, method=method):
                    url = f"/api/{path}".format(pk=self.shop.pk)
                    answer = getattr(client, method)(url, {}, format="json")
                    self.assertEqual(answer.status_code, 404)

    def test_every_admin_address_is_a_staff_view(self):
        self.assertEqual(len(STAFF_PATHS), 14)
        for entry in urls.urlpatterns:
            if str(entry.pattern).startswith("admin/"):
                self.assertTrue(issubclass(entry.callback.view_class, StaffView))

    def test_hidden_from_guests(self):
        self.assert_hidden(self.new_client(""))

    def test_hidden_from_guests_without_a_csrf_token(self):
        self.assert_hidden(self.new_client("", enforce_csrf_checks=True))

    def test_hidden_from_owners(self):
        self.assert_hidden(self.owner)

    def test_hidden_from_customers(self):
        self.assert_hidden(self.signed_in(User.objects.create_user("c@example.test", "x")))

    def test_hidden_from_staff_who_left(self):
        self.boss.is_active = False
        self.boss.save()
        self.assert_hidden(self.staff)

    def test_hidden_when_staff_rights_end_during_a_session(self):
        self.assertEqual(self.staff.get("/api/admin/status").status_code, 200)
        self.boss.is_staff = False
        self.boss.save()
        self.assert_hidden(self.staff)

    def test_hidden_on_a_shops_own_address(self):
        self.assert_hidden(self.signed_in(self.boss, shop="test"))

    def test_staff_can_open_every_page(self):
        question = HelpRequest.objects.create(shop=self.shop, subject="?")
        for page in ["status", "overview", "shops", f"shops/{self.shop.pk}", "help",
                     f"help/{question.pk}", "reports", "log"]:  # fmt: skip
            self.assertEqual(self.staff.get(f"/api/admin/{page}").status_code, 200, page)
        self.assertEqual(self.staff.get("/api/admin/shops/999999").status_code, 404)

    def test_actions_need_a_csrf_token(self):
        strict = self.new_client("", enforce_csrf_checks=True)
        strict.force_login(self.boss)
        self.assertEqual(self.act("complimentary", client=strict).status_code, 403)
        self.assertFalse(LogEntry.objects.exists())

    def test_admin_shows_no_customers(self):
        self.set_shop(accepts_pay_on_delivery=True)
        self.add()
        from store.tests.base import ADDRESS

        buyer = {**ADDRESS, "email": "zoe@buyer.test", "full_name": "Zoe Buyer", "payment_method": "delivery"}
        self.assertEqual(self.client.post("/api/checkout", buyer, format="json").status_code, 201)
        answer = self.staff.get(f"/api/admin/shops/{self.shop.pk}")
        self.assertEqual(len(answer.json()["latest_orders"]), 1)
        for private in ["zoe", "Zoe", ADDRESS["address"]]:
            self.assertNotIn(private, answer.content.decode())


class OwnerHelpPermissionTests(OperationsTestCase):
    def test_only_the_shops_own_questions(self):
        question = HelpRequest.objects.create(shop=self.shop, subject="Mine")
        rival = self.rival()
        self.assertEqual(rival.get("/api/manage/help").json()["count"], 0)
        self.assertEqual(rival.get(f"/api/manage/help/{question.pk}").status_code, 404)
        self.assertEqual(self.send(rival, f"manage/help/{question.pk}", {"body": "x"}).status_code, 404)
        self.assertEqual(question.messages.count(), 0)
        self.assertEqual(self.owner.get("/api/manage/help").json()["count"], 1)

    def test_guests_and_customers_cannot_ask(self):
        data = {"subject": "a", "body": "b"}
        self.assertEqual(self.send(self.new_client(""), "manage/help", data).status_code, 403)
        customer = self.signed_in(User.objects.create_user("c@example.test", "x"))
        self.assertEqual(self.send(customer, "manage/help", data).status_code, 404)

    def test_reports_cannot_be_read_by_the_shop(self):
        ShopReport.objects.create(shop=self.shop, kind="scam", explanation="secret", email="r@e.test")
        self.assertNotIn("secret", self.owner.get("/api/manage/shop").content.decode())
