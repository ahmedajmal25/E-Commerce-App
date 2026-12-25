import uuid

from django.test import override_settings

from accounts.models import User
from business.models import StaffMember
from store.tests.base import ADDRESS, StoreTestCase


def new_id():
    return str(uuid.uuid4())


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="")
class BusinessTestCase(StoreTestCase):
    """`self.user` owns the shop; there is one manager and one helper."""

    def setUp(self):
        super().setUp()
        self.set_shop(owner=self.user, accepts_pay_on_delivery=True)
        self.manager, self.helper = self.staff("manager"), self.staff("helper")
        self.owner = self.as_user(self.user)

    def staff(self, role, shop=None):
        user = User.objects.create_user(f"{role}{User.objects.count()}@example.test", "correct-horse-9")
        StaffMember.objects.create(shop=shop or self.shop, user=user, role=role)
        return user

    def as_user(self, user):
        client = self.new_client(shop="")
        client.force_login(user)
        return client

    def other_shop(self):
        """A second shop with its own owner and product."""
        owner = User.objects.create_user("other@example.test", "correct-horse-9")
        shop = self.make_shop("other", owner=owner)
        category = shop.categories.create(name="Tools")
        product = self.make_product("Saw", shop=shop, category=category)
        return shop, self.as_user(owner), product

    def buy(self, quantity=1, **extra):
        """A shopper orders and pays on delivery."""
        client = self.new_client()
        client.post("/api/cart/items", {"product_id": self.product.pk, "quantity": quantity}, format="json")
        data = {**ADDRESS, "payment_method": "delivery", **extra}
        response = client.post("/api/checkout", data, format="json")
        assert response.status_code == 201, response.content
        return self.shop.orders.get(number=response.json()["number"])

    def post(self, path, data=None, client=None):
        return (client or self.owner).post(f"/api/manage/{path}", data or {}, format="json")

    def get(self, path, client=None):
        return (client or self.owner).get(f"/api/manage/{path}")
