import re

from django.core import mail

from accounts.models import User
from business.models import Invitation, StaffMember

from .base import BusinessTestCase


class StaffTests(BusinessTestCase):
    def invite(self, email="new@example.test", role="helper"):
        with self.captureOnCommitCallbacks(execute=True):
            response = self.post("staff", {"email": email, "role": role})
        self.assertEqual(response.status_code, 201, response.content)
        return re.search(r"/invitation#(\S+)", mail.outbox[-1].body)[1]

    def accept(self, token, email):
        user = User.objects.create_user(email, "correct-horse-9")
        client = self.as_user(user)
        return client, client.post("/api/invitation/accept", {"token": token}, format="json")

    def test_invite_accept_and_remove(self):
        token = self.invite()
        seen = self.new_client(shop="").post("/api/invitation", {"token": token}, format="json")
        self.assertEqual(seen.json()["email"], "new@example.test")

        client, response = self.accept(token, "new@example.test")
        self.assertEqual(response.json()["role"], "helper")
        self.assertEqual(client.post("/api/invitation/accept", {"token": token}, format="json").status_code, 404)
        self.assertEqual(client.get("/api/manage/orders").status_code, 200)
        self.assertTrue(client.get("/api/auth/me").json()["user"]["has_shop"])

        member = StaffMember.objects.get(user__email="new@example.test")
        self.assertEqual(self.owner.delete(f"/api/manage/staff/{member.pk}").status_code, 204)
        self.assertEqual(client.get("/api/manage/orders").status_code, 404)

    def test_a_forwarded_link_is_no_use(self):
        token = self.invite()
        _client, response = self.accept(token, "someone@example.test")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(Invitation.objects.count(), 1)

    def test_one_person_several_shops(self):
        shop, _owner, _product = self.other_shop()
        StaffMember.objects.create(shop=shop, user=self.helper, role="manager")
        client = self.as_user(self.helper)
        self.assertEqual([s["role"] for s in client.get("/api/manage/shops").json()], ["manager", "helper"])
        client.post("/api/manage/shops", {"shop": self.shop.pk}, format="json")
        self.assertEqual(client.get("/api/manage/shop").json()["slug"], "test")
        client.post("/api/manage/shops", {"shop": shop.pk}, format="json")
        self.assertEqual(client.get("/api/manage/shop").json()["slug"], "other")
        self.assertEqual(self.owner.post("/api/manage/shops", {"shop": shop.pk}, format="json").status_code, 404)

    def test_another_shops_staff_are_out_of_reach(self):
        _shop, other, _product = self.other_shop()
        member = StaffMember.objects.get(user=self.helper)
        self.assertEqual(other.delete(f"/api/manage/staff/{member.pk}").status_code, 404)

    def test_manager_cannot_change_payments_or_close(self):
        manager = self.as_user(self.manager)
        patch = manager.patch("/api/manage/shop", {"accepts_pay_on_delivery": False}, format="json")
        self.assertEqual(patch.status_code, 403)
        self.shop.refresh_from_db()
        self.assertTrue(self.shop.accepts_pay_on_delivery)
        self.assertEqual(self.post("shop/publish", {"published": False}, manager).status_code, 403)

    def test_helper_sees_no_revenue(self):
        self.buy()
        data = self.get("overview", self.as_user(self.helper)).json()
        self.assertIsNone(data["current"]["revenue"])
        self.assertEqual(data["current"]["orders"], 1)
