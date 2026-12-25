import io
import zipfile
from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.core import mail
from django.test import SimpleTestCase, override_settings
from django.utils import timezone, translation
from rest_framework.exceptions import ValidationError

from accounts.models import User
from aftersales import documents, refunds, returns
from aftersales.models import Document, Refund, ReturnRequest, Seller
from store import checkout
from store.models import Order, Shop
from store.pricing import calculate, share_out
from store.product_list import ProductList, save_products
from store.tests.base import ADDRESS, StoreTestCase
from store.unit_price import parse_content, unit_price


class SumTests(SimpleTestCase):
    def test_shares_add_up_to_the_cent(self):
        self.assertEqual(sum(share_out(Decimal("10"), [1, 1, 1])), Decimal("10.00"))

    def test_two_rates_with_discount_and_shipping(self):
        shop = Shop(tax_rate=Decimal(19), shipping_fee=Decimal("4.90"), prices_include_tax=True)
        totals = calculate(shop, [(Decimal("20"), Decimal(19)), (Decimal("10"), Decimal(7))])
        self.assertEqual(sum(Decimal(line["gross"]) for line in totals.tax_lines), totals.total)
        self.assertEqual(totals.total, Decimal("34.90"))
        self.assertEqual([line["rate"] for line in totals.tax_lines], ["19.00", "7.00"])

    def test_unit_price(self):
        self.assertEqual(unit_price(Decimal("2.50"), Decimal("500"), "g"), {"price": "5.00", "per": "kg"})
        self.assertIsNone(unit_price(Decimal(1), Decimal(1), "kg"))
        self.assertIsNone(unit_price(Decimal(1), Decimal(5), "ml"))
        self.assertEqual(parse_content("6 x 0,33 l"), (Decimal("1.980"), "l"))
        self.assertEqual(parse_content("250", "Content (g)"), (Decimal("250.000"), "g"))
        self.assertIsNone(parse_content("3 parts"))


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="")
class AftersalesTestCase(StoreTestCase):
    def setUp(self):
        super().setUp()
        self.set_shop(tax_rate=Decimal(19), reduced_tax_rate=Decimal(7), prices_include_tax=True,
                      shipping_fee=Decimal("4.90"), owner=self.user, language="de")
        self.food = self.make_product("Tea", price="6.00", reduced_vat=True)
        Seller.objects.create(
            shop=self.shop, legal_name="Test GmbH", address="Weg 1", postal_code="10115",
            city="Berlin", tax_number="12/345/67890", email="shop@example.test", phone="030 1",
        )
        self.owner = self.new_client()
        self.owner.force_login(self.user)

    def buy(self, ship=True, quantity=2):
        self.add(quantity=quantity)
        self.add(self.food)
        number = self.client.post("/api/checkout", ADDRESS, format="json").json()["number"]
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post(f"/api/orders/{number}/demo-payment")
        order = Order.objects.get(number=number)
        if ship:
            with self.captureOnCommitCallbacks(execute=True):
                checkout.ship(order)
            order.refresh_from_db()
        return order

    def ask_return(self, order, quantity=1, **extra):
        item = order.items.get(product=self.product)
        with self.captureOnCommitCallbacks(execute=True):
            return self.client.post(
                f"/api/orders/{order.number}/returns",
                {"items": [{"id": item.pk, "quantity": quantity}], "name": "Ada",
                 "email": "ada@example.test", **extra},
                format="json",
            )  # fmt: skip

    def act(self, request_id, action, data=None):
        with self.captureOnCommitCallbacks(execute=True):
            return self.owner.post(f"/api/manage/returns/{request_id}/{action}", data or {}, format="json")


class DocumentTests(AftersalesTestCase):
    def test_invoice_on_shipping_with_split_vat(self):
        order = self.buy()
        invoice = order.documents.get()
        self.assertEqual(invoice.number, "INV-00001")
        self.assertEqual(sorted(l["rate"] for l in invoice.content["tax_lines"]), ["19.00", "7.00"])
        self.assertEqual(sum(Decimal(l["gross"]) for l in invoice.content["tax_lines"]), order.total)
        self.assertTrue(documents.pdf_of(invoice).startswith(b"%PDF"))
        self.assertEqual(mail.outbox[-1].attachments[0][0], "INV-00001.pdf")
        self.assertEqual(mail.outbox[-1].alternatives[0][1], "text/html")
        self.assertIn("Widerrufsrecht", mail.outbox[0].body)
        url = f"/api/orders/{order.number}/documents/INV-00001"
        self.assertEqual(self.client.get(url)["Content-Type"], "application/pdf")
        self.assertEqual(self.new_client().get(url).status_code, 404)

    def test_numbers_follow_without_gaps_and_documents_are_fixed(self):
        first, second = self.buy(), self.buy(quantity=1)
        self.assertEqual([d.number for d in Document.objects.all()], ["INV-00001", "INV-00002"])
        with self.assertRaises(TypeError):
            first.documents.get().save()

    def test_a_failed_shipment_uses_no_number(self):
        order = self.buy(ship=False)
        with patch("aftersales.documents.Document.objects.create", side_effect=RuntimeError):
            with self.assertRaises(RuntimeError):
                checkout.ship(order)
        with self.captureOnCommitCallbacks(execute=True):
            checkout.ship(order)
        self.assertEqual(order.documents.get().number, "INV-00001")

    def test_waits_for_seller_details(self):
        Seller.objects.filter(shop=self.shop).update(legal_name="")
        order = self.buy()
        self.assertEqual(order.documents.count(), 0)
        with self.captureOnCommitCallbacks(execute=True):
            answer = self.owner.patch("/api/manage/seller", {"legal_name": "Test GmbH"}, format="json")
        self.assertEqual(answer.json()["invoices_made"], 1)
        self.assertEqual(order.documents.get().number, "INV-00001")

    def test_small_business_has_no_vat_and_the_sentence(self):
        self.set_shop(small_business=True)
        order = self.buy()
        invoice = order.documents.get()
        self.assertEqual(order.tax, 0)
        self.assertIn("§ 19", invoice.content["note"])
        self.assertTrue(documents.pdf_of(invoice).startswith(b"%PDF"))

    def test_monthly_export(self):
        self.buy()
        day = timezone.now()
        answer = self.owner.get(f"/api/manage/documents/export?month={day.year}-{day.month:02d}")
        archive = zipfile.ZipFile(io.BytesIO(answer.content))
        self.assertIn("INV-00001.pdf", archive.namelist())
        self.assertIn("19.00", archive.read("documents.csv").decode("utf-8-sig"))


class ReturnTests(AftersalesTestCase):
    def test_full_flow_to_credit_note(self):
        order = self.buy()
        mail.outbox.clear()
        response = self.ask_return(order)
        self.assertEqual(response.status_code, 201)
        request = ReturnRequest.objects.get()
        self.assertTrue(request.is_withdrawal)
        self.assertIn("Red Book", mail.outbox[0].body)
        self.assertEqual(len(mail.outbox), 2)  # Customer and owner.

        self.assertEqual(self.act(request.pk, "accept", {"message": "ok"}).status_code, 200)
        before = self.stock()
        self.assertEqual(self.act(request.pk, "receive").status_code, 200)
        self.assertEqual(self.act(request.pk, "receive").status_code, 400)
        self.assertEqual(self.stock(), before + 1)

        data = {"amount": "10.00", "already_refunded": "0.00"}
        self.assertEqual(self.act(request.pk, "refund", data).status_code, 200)
        self.assertEqual(self.act(request.pk, "refund", data).status_code, 400)
        self.assertEqual(Refund.objects.count(), 1)
        credit = order.documents.get(kind="credit_note")
        self.assertEqual(credit.number, "CN-00001")
        self.assertEqual(credit.total, Decimal("10.00"))
        self.assertTrue(documents.pdf_of(credit).startswith(b"%PDF"))

    def test_cannot_return_more_than_bought(self):
        order = self.buy()
        self.assertEqual(self.ask_return(order, 3).status_code, 400)
        self.assertEqual(self.ask_return(order, 2).status_code, 201)
        self.assertEqual(self.ask_return(order, 1).status_code, 400)

    def test_a_withdrawal_needs_a_legal_reason_to_decline(self):
        order = self.buy()
        self.ask_return(order)
        request = ReturnRequest.objects.get()
        self.assertEqual(self.act(request.pk, "decline", {"message": "no"}).status_code, 400)
        self.assertEqual(self.act(request.pk, "decline", {"exemption": "hygiene"}).status_code, 200)

    def test_late_request_is_not_a_withdrawal(self):
        order = self.buy()
        with self.captureOnCommitCallbacks(execute=True):
            checkout.deliver(order)
        Order.objects.filter(pk=order.pk).update(delivered_at=timezone.now() - timezone.timedelta(days=60))
        order.refresh_from_db()
        self.ask_return(order, reason="damaged")
        self.assertFalse(ReturnRequest.objects.get().is_withdrawal)

    def test_withdrawal_before_sending_blocks_shipping_then_cancel_restocks_once(self):
        order = self.buy(ship=False)
        self.ask_return(order, 2)
        with self.assertRaises(ValidationError):
            checkout.ship(order)
        request = ReturnRequest.objects.get()
        self.act(request.pk, "receive")
        with self.captureOnCommitCallbacks(execute=True):
            checkout.cancel(order)
        self.assertEqual((self.stock(), self.stock(self.food)), (5, 5))

    def test_other_shops_cannot_reach_it(self):
        order = self.buy()
        self.ask_return(order)
        request = ReturnRequest.objects.get()
        stranger = User.objects.create_user("eve@example.test", "correct-horse-9")
        self.make_shop("other", owner=stranger)
        client = self.new_client("other")
        client.force_login(stranger)
        for url in [f"/api/manage/orders/{order.number}/aftersales",
                    f"/api/manage/documents/{order.documents.get().pk}"]:
            self.assertEqual(client.get(url).status_code, 404)
        self.assertEqual(client.post(f"/api/manage/returns/{request.pk}/accept").status_code, 404)
        self.assertEqual(client.get("/api/manage/returns").json()["count"], 0)


@override_settings(DEMO_PAYMENTS=False, STRIPE_SECRET_KEY="sk_test_x")
class RefundTests(AftersalesTestCase):
    def paid(self):
        self.add()
        with override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY=""):
            number = self.client.post("/api/checkout", ADDRESS, format="json").json()["number"]
        order = Order.objects.get(number=number)
        checkout.mark_paid(order, "pi_1")
        order.refresh_from_db()
        return order

    def test_never_more_than_paid_whatever_order_things_arrive(self):
        order = self.paid()
        client = MagicMock()
        with patch.object(checkout, "stripe_client", return_value=client):
            refunds.give_back(order, Decimal("5.00"), Decimal("0.00"))
            with self.assertRaises(ValidationError):
                refunds.give_back(order, Decimal("5.00"), Decimal("0.00"))
            refunds.stripe_refunded(order, Decimal("5.00"))  # Our own refund coming back.
            self.assertEqual(Refund.objects.count(), 1)
            refunds.stripe_refunded(order, Decimal("8.00"))  # 3 more, in Stripe's dashboard.
            refunds.stripe_refunded(order, Decimal("8.00"))
            with self.assertRaises(ValidationError):
                refunds.give_back(order, order.total, Decimal("8.00"))
            refunds.give_back(order, order.total - 8, Decimal("8.00"))
        self.assertEqual(refunds.refunded(order), order.total)
        order.refresh_from_db()
        self.assertIsNotNone(order.refunded_at)


class LegalTests(AftersalesTestCase):
    def test_no_template_code_is_left_in_any_page(self):
        for small_business in [False, True]:
            self.set_shop(small_business=small_business)
            for lang in ["en", "de", "fr", "es"]:
                for kind in ["imprint", "terms", "privacy", "withdrawal", "delivery"]:
                    text = self.client.get(f"/api/legal/{kind}", HTTP_X_LANGUAGE=lang).json()["text"]
                    self.assertNotRegex(text, r"\[!?[a-z_]+\]", (lang, kind))
            terms = self.client.get("/api/legal/terms", HTTP_X_LANGUAGE="en").json()["text"]
            self.assertIn("## 3. Prices and payment", terms)
            self.assertEqual("All prices include VAT" in terms, not small_business)
            self.assertEqual("we do not charge VAT" in terms, small_business)

    def test_what_is_missing_is_named_in_the_visitors_language(self):
        self.shop.seller.delete()
        for lang, words in [("de", "bitte ergänzen"), ("fr", "à compléter"), ("es", "por completar")]:
            self.assertIn(f"[{words}]", self.client.get("/api/legal/imprint", HTTP_X_LANGUAGE=lang).json()["text"])

    def test_pages_in_four_languages_and_editing(self):
        for lang in ["en", "de", "fr", "es"]:
            for kind in ["imprint", "terms", "privacy", "withdrawal", "delivery"]:
                page = self.client.get(f"/api/legal/{kind}", HTTP_X_LANGUAGE=lang).json()
                self.assertNotIn("{", page["text"], (lang, kind))
                self.assertTrue(page["title"])
        self.assertIn("Test GmbH", self.client.get("/api/legal/imprint").json()["text"])
        self.assertIn("/withdraw", self.client.get("/api/legal/withdrawal").json()["text"])
        url = "/api/manage/legal/terms"
        self.owner.put(url, {"language": "de", "text": "Eigene AGB"}, format="json")
        self.assertEqual(self.client.get("/api/legal/terms").json()["text"], "Eigene AGB")
        self.owner.delete(f"{url}?language=de")
        self.assertIn("Vertragspartner", self.client.get("/api/legal/terms").json()["text"])
        self.assertIn("terms", str(self.client.get("/api/checkout/legal").json()["links"]))


class ImportTests(StoreTestCase):
    def test_vat_and_content_columns(self):
        self.set_shop(tax_rate=Decimal(19))
        text = "name;price;MwSt;Inhalt\nTee;4,00;7%;100 g\nVase;9;19%;\n"
        rows = ProductList.read(text.encode()).check(self.shop)
        self.assertEqual([r.errors for r in rows], [[], []])
        save_products(self.shop, rows)
        tea = self.shop.products.get(name="Tee")
        self.assertEqual((tea.reduced_vat, tea.content_amount, tea.content_unit), (True, 100, "g"))
        self.assertEqual(tea.unit_price, {"price": "40.00", "per": "kg"})
