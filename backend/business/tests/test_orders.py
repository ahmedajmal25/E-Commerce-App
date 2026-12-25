from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile

from .base import BusinessTestCase, new_id


class TimelineTests(BusinessTestCase):
    def test_who_did_what(self):
        order = self.buy()
        note = {"text": "Called", "request_id": new_id()}
        self.post(f"orders/{order.number}/notes", note)
        self.assertEqual(self.post(f"orders/{order.number}/notes", note).status_code, 200)
        self.post(f"orders/{order.number}/ship", client=self.as_user(self.helper))
        events = self.get(f"orders/{order.number}/timeline").json()
        self.assertEqual([e["kind"] for e in events], ["placed", "note", "shipped"])
        self.assertEqual(events[2]["by"], self.helper.display_name)

    def test_notes_of_others_need_a_manager(self):
        order = self.buy()
        pk = self.post(f"orders/{order.number}/notes", {"text": "x", "request_id": new_id()}).json()["id"]
        helper = self.as_user(self.helper)
        self.assertEqual(helper.delete(f"/api/manage/orders/{order.number}/notes/{pk}").status_code, 403)
        self.assertEqual(self.owner.delete(f"/api/manage/orders/{order.number}/notes/{pk}").status_code, 204)


class ShippingTests(BusinessTestCase):
    def test_ship_many_at_once(self):
        first, second = self.buy(), self.buy()
        result = self.post("orders/ship", {"numbers": [first.number, second.number, "SM-0"], "carrier": "dhl"}).json()
        self.assertEqual(sorted(result["shipped"]), sorted([first.number, second.number]))
        self.assertEqual(result["failed"][0]["number"], "SM-0")
        again = self.post("orders/ship", {"numbers": [first.number]}).json()
        self.assertEqual((again["shipped"], len(again["failed"])), ([], 1))

    def test_carriers_file(self):
        order = self.buy()
        _shop, other, _product = self.other_shop()

        def upload(client, **extra):
            text = f"Referenz;Sendungsnummer\n{order.number.replace('-', '')};00340434161094\nxx;1\n"
            file = SimpleUploadedFile("dhl.csv", text.encode())
            return client.post("/api/manage/orders/tracking", {"file": file, "carrier": "dhl", **extra})

        preview = upload(self.owner).json()
        self.assertEqual((len(preview["ready"]), len(preview["problems"])), (1, 1))
        self.assertEqual(upload(other, confirm="true").json()["ready"], [])
        self.assertEqual(upload(self.owner, confirm="true").json()["shipped"], [order.number])
        order.refresh_from_db()
        self.assertEqual((order.status, order.carrier, order.tracking_number), ("shipped", "dhl", "00340434161094"))

    def test_packing_list(self):
        self.buy(quantity=2)
        self.buy()
        data = self.get("orders/packing").json()
        self.assertEqual(len(data["orders"]), 2)
        self.assertEqual(data["products"][0]["quantity"], 3)


class ByHandTests(BusinessTestCase):
    def sale(self, **extra):
        return {
            "request_id": new_id(),
            "items": [{"product": self.product.pk, "quantity": 2}],
            "payment_method": "cash",
            **extra,
        }

    def test_a_sale_over_the_counter(self):
        self.set_shop(shipping_fee=5)
        data = self.sale()
        with self.captureOnCommitCallbacks(execute=True):
            first = self.post("orders/by-hand", data)
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(self.post("orders/by-hand", data).status_code, 200)  # A double click.
        order = self.shop.orders.get()
        self.assertEqual((order.status, order.payment_method, order.shipping), ("delivered", "cash", 0))
        self.assertIsNotNone(order.paid_at)
        self.assertEqual((self.stock(), mail.outbox), (3, []))

    def test_a_counter_sale_is_invoiced(self):
        details = {
            "legal_name": "Muster GmbH", "address": "Weg 1", "postal_code": "10115",
            "city": "Berlin", "tax_number": "12/345/67890", "phone": "030 1",
        }
        # One sale before the shop's details are complete, one after.
        self.post("orders/by-hand", self.sale())
        saved = self.owner.patch("/api/manage/seller", details, format="json")
        self.assertEqual(saved.status_code, 200, saved.content)
        self.assertEqual(self.post("orders/by-hand", self.sale()).status_code, 201)
        self.assertEqual([o.documents.count() for o in self.shop.orders.all()], [1, 1])

    def test_total_without_saving(self):
        total = self.post("orders/by-hand/total", self.sale()).json()
        self.assertEqual(total["total"], "21.00")
        self.assertEqual((self.stock(), self.shop.orders.count()), (5, 0))

    def test_pay_later(self):
        data = self.sale(payment_method="later", handed_over=True)
        self.assertEqual(self.post("orders/by-hand", data).status_code, 400)
        number = self.post("orders/by-hand", {**data, "full_name": "Bo"}).json()["number"]
        self.assertIsNone(self.shop.orders.get().paid_at)
        self.post(f"orders/{number}/paid", {"method": "terminal"})
        self.post(f"orders/{number}/paid", {"method": "cash"})
        order = self.shop.orders.get()
        self.assertEqual(order.payment_method, "terminal")

    def test_not_more_than_there_is_and_only_own_products(self):
        data = self.sale(items=[{"product": self.product.pk, "quantity": 6}])
        self.assertEqual(self.post("orders/by-hand", data).status_code, 400)
        _shop, _other, saw = self.other_shop()
        data = self.sale(items=[{"product": saw.pk, "quantity": 1}])
        self.assertEqual(self.post("orders/by-hand", data).status_code, 400)
        self.assertEqual(self.stock(), 5)
