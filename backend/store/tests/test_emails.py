import re
import tempfile
from datetime import datetime, timedelta
from io import BytesIO
from unittest.mock import patch

from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.core import mail
from django.core.files.base import ContentFile
from django.test import override_settings

from PIL import Image

from accounts.models import User
from store.email_layout import shop_look
from store.emails import send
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
        self.assertIn("2 x Red Book: €20.00", message.body)
        self.assertIn("Total: €21.00", message.body)

    def test_mail_problem_does_not_undo_the_payment(self):
        with (
            patch("store.emails.EmailMultiAlternatives.send", side_effect=OSError),
            self.assertLogs("store.emails", "ERROR"),
        ):
            _, response = self.buy()
        self.assertEqual((response.status_code, Order.objects.get().status), (200, "paid"))


class ConfirmEmailTests(StoreTestCase):
    def register(self, client):
        data = {"email": "new@example.test", "password": "long-enough-42", "first_name": "New"}
        return client.post("/api/auth/register", data, format="json")

    def token(self):
        return re.search(r"/confirm-email#(\S+)", mail.outbox[-1].body)[1]

    def confirm(self, token):
        # Another browser: the link is often opened on a phone.
        return self.new_client().post("/api/auth/email/confirm", {"token": token}, format="json")

    def confirmed(self, client):
        return client.get("/api/auth/me").json()["user"]["email_confirmed"]

    def test_link_confirms_even_twice(self):
        self.assertFalse(self.register(self.client).json()["user"]["email_confirmed"])
        self.assertEqual(mail.outbox[-1].to, ["new@example.test"])
        self.assertIn("http://test.localhost", mail.outbox[-1].body)
        for _ in range(2):
            self.assertEqual(self.confirm(self.token()).status_code, 200)
        self.assertTrue(self.confirmed(self.client))

    def test_expired_forged_and_outdated_links_do_nothing(self):
        self.register(self.client)
        token = self.token()
        self.assertEqual(self.confirm(token[:-2] + "xx").status_code, 400)
        with patch("django.core.signing.time.time", return_value=datetime.now().timestamp() + 8 * 86400):
            self.assertEqual(self.confirm(token).status_code, 400)
        User.objects.filter(email="new@example.test").update(email="moved@example.test")
        self.assertEqual(self.confirm(token).status_code, 400)
        self.assertFalse(self.confirmed(self.client))

    @override_settings(DEMO_EMAILS=False)
    def test_sending_again(self):
        self.assertEqual(self.client.post("/api/auth/email/send").status_code, 403)
        self.register(self.client)
        answer = self.client.post("/api/auth/email/send")
        self.assertEqual((answer.json(), len(mail.outbox)), ({"sent": True}, 2))
        self.confirm(self.token())
        self.assertEqual(self.client.post("/api/auth/email/send").json(), {"sent": False})
        self.assertEqual(len(mail.outbox), 2)

    @override_settings(DEMO_EMAILS=True)
    def test_only_development_shows_the_link(self):
        self.register(self.client)
        self.assertIn("/confirm-email#", self.client.post("/api/auth/email/send").json()["demo_link"])

    def test_sign_up_survives_a_mail_failure(self):
        with patch("store.emails.EmailMultiAlternatives.send", side_effect=OSError):
            self.assertEqual(self.register(self.client).status_code, 201)
            self.assertEqual(self.client.post("/api/auth/email/send").status_code, 503)

    def test_a_password_reset_confirms_too(self):
        User.objects.filter(pk=self.user.pk).update(email_confirmed_at=None)
        self.client.post("/api/auth/password-reset", {"email": self.user.email}, format="json")
        uid, token = re.search(r"/reset-password#([^/\s]+)/(\S+)", mail.outbox[-1].body).groups()
        data = {"uid": uid, "token": token, "password": NEW}
        self.client.post("/api/auth/password-reset/confirm", data, format="json")
        self.user.refresh_from_db()
        self.assertTrue(self.user.email_confirmed_at)

    def test_a_shop_opens_only_after_its_owner_confirmed(self):
        self.set_shop(owner=self.user, is_published=False)
        User.objects.filter(pk=self.user.pk).update(email_confirmed_at=None)
        owner = self.new_client(shop="")
        owner.force_login(User.objects.get(pk=self.user.pk))

        def publish(value=True):
            return owner.post("/api/manage/shop/publish", {"published": value}, format="json")

        self.assertEqual(publish().status_code, 400)
        self.assertEqual(publish(False).status_code, 200)
        User.objects.get(pk=self.user.pk).confirm_email()
        self.assertTrue(publish().json()["is_published"])


def html(message):
    content, kind = message.alternatives[0]
    assert kind == "text/html"
    return content


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="")
class HtmlEmailTests(StoreTestCase):
    def order(self, language="en", **shop):
        self.set_shop(**shop)
        self.sign_in()
        self.add(quantity=2)
        number = self.client.post("/api/checkout", ADDRESS, format="json").json()["number"]
        Order.objects.filter(number=number).update(language=language)
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post(f"/api/orders/{number}/demo-payment")
        return Order.objects.get()

    def test_order_table_and_button_leave_the_text_as_it_was(self):
        self.product.image_url = "/media/products/red.jpg"
        self.product.save()
        order = self.order(contact_email="hi@example.test")
        message = mail.outbox[0]
        link = f"{order.shop.url}/orders/{order.number}#{order.access_key}"
        self.assertIn(f"See your order: {link}\n", message.body)
        self.assertIn("Delivery address:\nAda Shopper\n1 Main Street", message.body)
        page = html(message)
        self.assertIn(f'href="{link}"', page)
        self.assertIn(f'src="{order.shop.url}/media/products/red.jpg"', page)
        for part in ["Red Book", "2&nbsp;&times;", "€20.00", "€21.00", "1 Main Street", "See your order"]:
            self.assertIn(part, page)
        self.assertEqual(message.reply_to, ["hi@example.test"])

    def test_what_people_typed_is_escaped(self):
        self.product.name = "<script>x</script>"
        self.product.save()
        self.order(name='A "<img src=x>" & B')
        message = mail.outbox[0]
        page = html(message)
        self.assertIn("<script>x</script>", message.body)
        for raw in ["<script>", "<img src=x>"]:
            self.assertNotIn(raw, page)
        self.assertIn("&lt;script&gt;x&lt;/script&gt;", page)
        self.assertIn("&lt;img src=x&gt;&quot; &amp; B", page)

    def test_each_language(self):
        self.product.stock = 20
        self.product.save()
        for language, label in [
            ("en", "See your order"), ("de", "Bestellung ansehen"),
            ("fr", "Voir votre commande"), ("es", "Ver su pedido"),
        ]:  # fmt: skip
            with self.subTest(language):
                Order.objects.all().delete()
                mail.outbox.clear()
                self.order(language)
                page = html(mail.outbox[0])
                self.assertIn(f'<html lang="{language}"', page)
                self.assertIn(f">{label}</span></a>", page)

    def test_the_logo_travels_with_the_email(self):
        def email_with(name, size=None):
            picture = BytesIO()
            if size:
                Image.new("RGB", size, "red").save(picture, "WEBP")
            self.shop.logo.save(name, ContentFile(picture.getvalue() or b"broken"))
            send("ada@example.test", "Hello", ["Hi."], self.shop, [("a.pdf", b"%PDF", "application/pdf")])
            return mail.outbox[-1]

        with tempfile.TemporaryDirectory() as folder, override_settings(MEDIA_ROOT=folder):
            message = email_with("square.webp", (500, 400))
            page = html(message)
            self.assertIn('src="cid:logo" alt="" width="55" height="44"', page)
            self.assertIn(">test shop</span>", page.partition("<h1")[0])  # Beside the logo.
            parts = [(part.get_content_type(), part["Content-ID"]) for part in message.message().walk()]
            self.assertIn(("image/png", "<logo>"), parts)
            self.assertIn(("application/pdf", None), parts)

            page = html(email_with("wide.webp", (800, 100)))
            self.assertIn('alt="test shop" width="220" height="28"', page)
            self.assertNotIn(">test shop</span>", page.partition("<h1")[0])

            self.assertNotIn("cid:", html(email_with("broken.webp")))
            self.shop.logo.storage.delete(self.shop.logo.name)
            send("ada@example.test", "Hello", ["Hi."], self.shop)  # Still goes out.
            self.assertIn(">test shop</span>", html(mail.outbox[-1]))

    def test_shop_and_platform_look(self):
        self.set_shop(accent="#ffffff")
        self.client.post("/api/auth/password-reset", {"email": self.user.email}, format="json")
        page = html(mail.outbox[0])
        self.assertIn("color:#000000", page)  # Readable on a white button.
        send(self.user.email, "Hello", ["From the platform."])
        self.assertIn("#2e1538", html(mail.outbox[1]))
        self.assertIn("ShopMind", html(mail.outbox[1]))
        self.assertEqual(shop_look("#1f6f54")["on_button"], "#ffffff")
        self.assertEqual(shop_look("#ffdc2e")["on_button"], "#000000")
