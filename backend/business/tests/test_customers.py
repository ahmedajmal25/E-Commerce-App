from store.models import Order

from .base import BusinessTestCase, new_id


class CustomerTests(BusinessTestCase):
    def customer_id(self, client=None):
        return self.get("customers", client).json()["results"][0]["id"]

    def test_list_search_note_and_export(self):
        self.buy(email="Ada@Example.test", full_name="Ada Lovelace")
        order = self.buy(email="ada@example.test", full_name="Ada L.")
        Order.objects.filter(pk=order.pk).update(paid_at=order.created_at, status="paid")
        row = self.get("customers").json()["results"][0]
        self.assertEqual((row["email"], row["name"], row["orders"]), ("ada@example.test", "Ada L.", 2))
        self.assertEqual(row["total_spent"], str(order.total))
        self.assertEqual(self.get("customers?query=lovelace").json()["count"], 1)
        self.assertEqual(self.get("customers?query=zzz").json()["count"], 0)
        self.assertIsNone(self.get("customers", self.as_user(self.helper)).json()["results"][0]["total_spent"])
        self.owner.patch(f"/api/manage/customers/{row['id']}", {"note": "Likes tea"}, format="json")
        self.assertEqual(self.get(f"customers/{row['id']}").json()["note"], "Likes tea")
        self.assertIn(b"Likes tea", self.get("customers/export").content)
        data = self.get(f"customers/{row['id']}/export").json()
        self.assertEqual(len(data["orders"]), 2)

    def test_another_shop_sees_nothing(self):
        self.buy()
        pk = self.customer_id()
        _shop, other, _product = self.other_shop()
        self.assertEqual(self.get("customers", other).json()["count"], 0)
        for path in [f"customers/{pk}", f"customers/{pk}/export"]:
            self.assertEqual(self.get(path, other).status_code, 404)
        self.assertEqual(self.post(f"customers/{pk}/erase", client=other).status_code, 404)

    def test_erase_keeps_what_the_books_need(self):
        order = self.buy(note="Ring twice", phone="030 123456")
        pk = self.customer_id()
        self.assertEqual(self.get("customers?query=123456").json()["count"], 1)
        self.assertEqual(self.get("orders?query=123456").json()["count"], 1)
        self.assertEqual(self.get(f"customers/{pk}/export").json()["orders"][0]["phone"], "030 123456")
        self.assertEqual(self.post(f"customers/{pk}/erase").status_code, 400)  # Still open.
        self.post(f"orders/{order.number}/notes", {"text": "Nice", "request_id": new_id()})
        self.post(f"orders/{order.number}/ship", {"tracking_number": "123"})
        self.post(f"orders/{order.number}/deliver")
        self.assertEqual(self.post(f"customers/{pk}/erase").status_code, 204)
        order.refresh_from_db()
        self.assertEqual((order.email, order.phone, order.note, order.user), ("", "", "", None))
        self.assertEqual((order.full_name, order.tracking_number), ("Ada Shopper", ""))
        self.assertFalse(order.events.filter(kind="note").exists())
        self.assertEqual(self.get("customers").json()["count"], 0)

    def test_delete_own_account(self):
        self.sign_in()
        order = self.buy()
        shopper = self.new_client()
        from accounts.models import User

        user = User.objects.create_user("leaver@example.test", "correct-horse-9")
        Order.objects.filter(pk=order.pk).update(user=user)
        shopper.force_login(user)
        self.assertEqual(shopper.post("/api/account/delete", {"password": "no"}, format="json").status_code, 400)
        response = shopper.post("/api/account/delete", {"password": "correct-horse-9"}, format="json")
        self.assertEqual(response.status_code, 204, response.content)
        self.assertFalse(User.objects.filter(pk=user.pk).exists())
        self.assertIsNone(Order.objects.get(pk=order.pk).user)

    def test_an_owner_cannot_delete_themselves(self):
        response = self.owner.post("/api/account/delete", {"password": "correct-horse-9"}, format="json")
        self.assertEqual(response.status_code, 400)
