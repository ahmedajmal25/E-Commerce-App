import re
from datetime import datetime, timedelta
from unittest.mock import patch

from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core import mail
from django.test import override_settings

from store.models import Order

from .base import ADDRESS, StoreTestCase

NEW = "brand-new-pass-7"


class PasswordResetTests(StoreTestCase):
    def ask(self, email="ada@example.test", **extra):
        return self.client.post("/api/auth/password-reset", {"email": email}, format="json", **extra)

    def link(self):
        self.ask()
        uid, token = re.search(r"/reset-password#([^/\s]+)/(\S+)", mail.outbox[-1].body).groups()
        return {"uid": uid, "token": token}

    def confirm(self, link, password=NEW):
        return self.client.post(
            "/api/auth/password-reset/confirm", {**link, "password": password}, format="json"
        )

    def can_sign_in(self, password):
        data = {"email": "ada@example.test", "password": password}
        return self.new_client().post("/api/auth/login", data, format="json").status_code == 200

    def test_reset_works_once_and_signs_out_everywhere(self):
        elsewhere = self.new_client()
        elsewhere.force_login(self.user)
        link = self.link()
        self.assertEqual(mail.outbox[0].to, ["ada@example.test"])
        self.assertEqual(self.confirm(link).status_code, 204)
        self.assertTrue(self.can_sign_in(NEW))
        self.assertFalse(self.can_sign_in("correct-horse-9"))
        self.assertIsNone(elsewhere.get("/api/auth/me").json()["user"])
        self.assertEqual(self.confirm(link, "another-pass-8").status_code, 400)

    def test_unknown_and_disabled_accounts_look_the_same(self):
        self.assertEqual(self.ask("nobody@example.test").status_code, 204)
        self.user.is_active = False
        self.user.save()
        self.assertEqual(self.ask().status_code, 204)
        self.assertEqual(mail.outbox, [])

    def test_bad_links_and_weak_passwords_change_nothing(self):
        link = self.link()
        for bad in [{"uid": "!!"}, {"uid": "OTk5"}, {"uid": "_w"}, {"token": "x"}]:
            with self.subTest(bad):
                self.assertIn("detail", self.confirm({**link, **bad}).json())
        self.assertIn("password", self.confirm(link, "12345").json())
        self.assertTrue(self.can_sign_in("correct-horse-9"))

    def test_link_expires_after_an_hour(self):
        link = self.link()
        later = datetime.now() + timedelta(minutes=61)
        with patch.object(PasswordResetTokenGenerator, "_now", return_value=later):
            self.assertEqual(self.confirm(link).status_code, 400)

    def test_one_inbox_cannot_be_flooded(self):
        codes = [self.ask(HTTP_X_FORWARDED_FOR=f"9.9.9.{n}").status_code for n in range(6)]
        self.assertEqual((codes[4], codes[5]), (204, 429))
        self.assertEqual(len(mail.outbox), 5)

    def test_mail_server_problem_is_reported(self):
        with (
            patch("accounts.views.send_password_reset", side_effect=ConnectionRefusedError),
            self.assertLogs("accounts.views", "ERROR"),
        ):
            self.assertEqual(self.ask().status_code, 503)


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="")
class OrderEmailTests(StoreTestCase):
    def buy(self):
        self.sign_in()
        self.add(quantity=2)
        number = self.client.post("/api/checkout", ADDRESS, format="json").json()["number"]
        self.assertEqual(mail.outbox, [])
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(f"/api/orders/{number}/demo-payment")
        return number, response

    def test_one_confirmation_once_paid(self):
        from store.checkout import mark_paid

        number, _ = self.buy()
        with self.captureOnCommitCallbacks(execute=True):
            mark_paid(Order.objects.get())
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, ["ada@example.test"])
        self.assertIn(number, message.subject)
        self.assertIn("2 x Red Book: 20.00 USD", message.body)
        self.assertIn("Total: 21.00 USD", message.body)

    def test_mail_problem_does_not_undo_the_payment(self):
        with (
            patch("store.emails.EmailMessage.send", side_effect=OSError),
            self.assertLogs("store.emails", "ERROR"),
        ):
            _, response = self.buy()
        self.assertEqual((response.status_code, Order.objects.get().status), (200, "paid"))
