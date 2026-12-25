from django.test import override_settings

from operations.models import Suspension
from store.models import Order
from store.tests.base import ADDRESS

from .test_aftersales import AftersalesTestCase


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="")
class SuspendedShopTests(AftersalesTestCase):
    def suspend(self):
        Suspension.objects.create(shop=self.shop, ground="other", reason="Test")

    def test_customers_keep_their_orders_invoices_and_withdrawal(self):
        order = self.buy()
        self.suspend()
        guest = self.new_client()
        path = f"/api/orders/{order.number}"
        self.assertEqual(guest.post(f"{path}/lookup", {"key": order.access_key}, format="json").status_code, 200)
        self.assertEqual(guest.get(path).status_code, 200)
        self.assertEqual(guest.get(f"{path}/aftersales").json()["may_return"], True)
        self.assertEqual(guest.get(f"{path}/documents/INV-00001").status_code, 200)
        self.assertEqual(self.ask_return(order).status_code, 201)
        for kind in ["imprint", "terms", "withdrawal"]:
            self.assertEqual(guest.get(f"/api/legal/{kind}").status_code, 200)
        shop = guest.get("/api/shop").json()
        self.assertFalse(shop["is_open"])
        self.assertEqual(shop["service"]["payment_methods"], [])

    def test_browsing_and_buying_stay_closed(self):
        self.add()
        number = self.client.post("/api/checkout", ADDRESS, format="json").json()["number"]
        self.suspend()
        for url in ["/api/products", "/api/cart", "/api/categories"]:
            self.assertEqual(self.client.get(url).status_code, 404, url)
        for url in [f"/api/orders/{number}/demo-payment", f"/api/orders/{number}/reorder"]:
            self.assertEqual(self.client.post(url).status_code, 404, url)
        self.assertEqual(Order.objects.get(number=number).status, Order.Status.PENDING)

    def test_a_shop_that_never_sold_shows_nothing(self):
        self.suspend()
        self.assertIsNone(self.client.get("/api/shop").json()["service"])
        self.assertEqual(self.client.get("/api/legal/imprint").status_code, 404)

