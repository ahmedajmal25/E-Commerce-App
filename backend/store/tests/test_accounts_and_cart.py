from rest_framework.test import APIClient

from store.models import Cart

from .base import StoreTestCase


class CartTests(StoreTestCase):
    def test_guest_cart_totals_include_tax(self):
        self.add(quantity=2)
        cart = self.add().json()
        self.assertEqual(cart["count"], 3)
        self.assertEqual((cart["subtotal"], cart["tax"], cart["total"]), ("30.00", "1.50", "31.50"))

    def test_cannot_exceed_stock(self):
        self.assertEqual(self.add(quantity=6).status_code, 400)
        cart = self.add(quantity=5).json()
        self.assertEqual(self.add().status_code, 400)
        url = f"/api/cart/items/{cart['items'][0]['id']}"
        self.assertEqual(self.client.patch(url, {"quantity": 6}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(url, {"quantity": 0}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(url, {"quantity": 1}, format="json").json()["count"], 1)
        self.assertEqual(self.client.delete(url).json()["count"], 0)

    def test_cannot_touch_someone_elses_cart(self):
        item = self.add().json()["items"][0]["id"]
        stranger = APIClient()
        self.assertEqual(stranger.delete(f"/api/cart/items/{item}").status_code, 404)
        self.assertEqual(stranger.get("/api/cart").json()["count"], 0)


class AccountTests(StoreTestCase):
    credentials = {"email": "ada@example.test", "password": "correct-horse-9"}

    def test_guest_cart_moves_into_account_without_exceeding_stock(self):
        cart = Cart.objects.create(shop=self.shop, user=self.user)
        cart.items.create(product=self.product, quantity=3)
        self.add(quantity=4)
        self.assertEqual(
            self.client.post("/api/auth/login", self.credentials, format="json").status_code, 200
        )
        self.assertEqual(self.client.get("/api/cart").json()["count"], 5)
        self.assertEqual(Cart.objects.count(), 1)

    def test_signing_out_does_not_leave_the_cart_behind(self):
        self.client.post("/api/auth/login", self.credentials, format="json")
        self.add()
        self.client.post("/api/auth/logout")
        self.assertIsNone(self.client.get("/api/auth/me").json()["user"])
        self.assertEqual(self.client.get("/api/cart").json()["count"], 0)

    def test_register(self):
        data = {"email": "New@Example.test", "password": "long-enough-42", "first_name": "New"}
        response = self.client.post("/api/auth/register", data, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(self.client.get("/api/auth/me").json()["user"]["email"], "new@example.test")
        again = self.client.post("/api/auth/register", data, format="json")
        self.assertIn("email", again.json())

    def test_weak_password_and_wrong_password_are_refused(self):
        data = {"email": "b@example.test", "password": "12345", "first_name": "B"}
        self.assertIn("password", self.client.post("/api/auth/register", data, format="json").json())
        wrong = {**self.credentials, "password": "nope"}
        self.assertEqual(
            self.client.post("/api/auth/login", wrong, format="json").status_code, 400
        )

    def test_profile_cannot_change_privileges_or_email(self):
        self.sign_in()
        self.client.patch(
            "/api/auth/profile",
            {"first_name": "Grace", "is_staff": True, "email": "x@example.test"},
            format="json",
        )
        self.user.refresh_from_db()
        self.assertEqual(
            (self.user.first_name, self.user.is_staff, self.user.email),
            ("Grace", False, "ada@example.test"),
        )

    def test_sign_in_is_rate_limited(self):
        codes = [
            self.client.post("/api/auth/login", {}, format="json").status_code for _ in range(21)
        ]
        self.assertEqual(codes[-1], 429)

    def test_guessing_one_password_is_limited_whatever_the_address(self):
        codes = [
            self.client.post(
                "/api/auth/login",
                {"email": "ADA@example.test ", "password": "guess"},
                format="json",
                HTTP_X_FORWARDED_FOR=f"9.9.9.{n}",
            ).status_code
            for n in range(11)
        ]
        self.assertEqual((codes[0], codes[-1]), (400, 429))

    def test_csrf_is_enforced_even_for_guests(self):
        client = APIClient(enforce_csrf_checks=True)
        data = {"product_id": self.product.pk}
        self.assertEqual(client.post("/api/cart/items", data, format="json").status_code, 403)
        self.assertEqual(
            client.post("/api/auth/login", self.credentials, format="json").status_code, 403
        )
        client.get("/api/auth/me")
        token = client.cookies["csrftoken"].value
        response = client.post("/api/cart/items", data, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(response.status_code, 200)
