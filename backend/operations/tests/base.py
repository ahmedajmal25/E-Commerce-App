from datetime import timedelta

from django.test import override_settings
from django.utils import timezone

from accounts.models import User
from store.tests.base import StoreTestCase


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="", SUPPORT_EMAIL="")
class OperationsTestCase(StoreTestCase):
    def setUp(self):
        super().setUp()
        self.set_shop(owner=self.user, contact_email="ada@example.test")
        self.boss = User.objects.create_user("boss@example.test", "x", is_staff=True)
        self.staff = self.signed_in(self.boss)
        self.owner = self.signed_in(self.user)

    def signed_in(self, user, shop=""):
        client = self.new_client(shop)
        client.force_login(user)
        return client

    def rival(self):
        """The signed-in owner of another shop."""
        user = User.objects.create_user("rival@example.test", "x")
        self.make_shop("rival", owner=user)
        return self.signed_in(user)

    def act(self, action, data=None, client=None):
        """One of the actions on self.shop, with everything it sends."""
        with self.captureOnCommitCallbacks(execute=True):
            return (client or self.staff).post(
                f"/api/admin/shops/{self.shop.pk}/{action}", data or {}, format="json"
            )

    def send(self, client, path, data):
        with self.captureOnCommitCallbacks(execute=True):
            return client.post(f"/api/{path}", data, format="json")

    def day(self, days):
        return (timezone.now() + timedelta(days=days)).date()
