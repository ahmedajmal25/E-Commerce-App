from pathlib import Path

from babel.messages.pofile import read_po
from django.conf import settings
from django.core import mail
from django.test import SimpleTestCase, override_settings

from store.models import Order
from store.product_list import ProductList
from store.shipping import CARRIERS, tracking_link

from .base import ADDRESS, StoreTestCase

FRENCH = {"HTTP_X_LANGUAGE": "fr"}


@override_settings(DEMO_PAYMENTS=True, STRIPE_SECRET_KEY="")
class DeliveryTests(StoreTestCase):
    def setUp(self):
        super().setUp()
        self.shop.shipping_fee, self.shop.shipping_fee_abroad = 5, 12
        self.shop.free_shipping_over = 15
        self.shop.accepts_pay_on_delivery = True
        self.shop.ships_abroad_to = ["FR"]
        self.shop.save()
        self.add(quantity=2)

    def order(self, **details):
        data = {**ADDRESS, "payment_method": "delivery", **details}
        with self.captureOnCommitCallbacks(execute=True):
            return self.client.post("/api/checkout", data, format="json")

    def shipping(self, query=""):
        return self.client.get(f"/api/cart{query}").json()["shipping"]

    def test_the_cart_and_the_order_charge_the_same(self):
        self.assertEqual(self.shipping(), "0.00")  # Over the free shipping limit.
        self.assertEqual(self.shipping("?country=FR"), "12.00")
        self.assertEqual(self.shipping("?pickup=true"), "0.00")
        self.assertEqual(self.order(country="FR").status_code, 201)
        self.assertEqual(str(Order.objects.get().shipping), "12.00")

    def test_only_countries_the_shop_delivers_to(self):
        for country in ["US", "France", ""]:
            with self.subTest(country):
                self.assertIn("country", self.order(country=country).json())

    def test_pickup_needs_no_address(self):
        details = {"pickup": True, "address": "", "city": "", "postal_code": "", "country": ""}
        self.assertIn("pickup", self.order(**details).json())
        self.shop.offers_pickup, self.shop.pickup_address = True, "Hauptstr. 1, Berlin"
        self.shop.save()
        self.assertEqual(self.order(**details).status_code, 201)
        self.assertIn("Hauptstr. 1, Berlin", mail.outbox[0].body)
        order = Order.objects.get()
        self.assertEqual(order.status_label, "Confirmed, pay at pickup")

    def test_tracking_link_is_safe_and_reaches_the_customer(self):
        from store.checkout import ship

        self.order()
        mail.outbox.clear()
        with self.captureOnCommitCallbacks(execute=True):
            ship(Order.objects.get(), "dhl", "0034 & more")
        self.assertIn("piececode=0034%20%26%20more", mail.outbox[0].body)
        self.assertIn("DHL", mail.outbox[0].body)

    def test_parcels_to_send_leave_out_pickups(self):
        self.shop.offers_pickup, self.shop.pickup_address = True, "Hauptstr. 1, Berlin"
        self.shop.owner = self.user
        self.shop.save()
        self.order()
        self.add()
        self.order(pickup=True)
        self.sign_in()
        url = "/api/manage/export/orders"
        lines = self.client.get(f"{url}?status=to_ship").content.decode().splitlines()
        self.assertEqual((len(lines), Order.objects.count()), (2, 2))
        self.assertIn(",DE,", lines[1])

    def test_messages_and_emails_use_the_right_language(self):
        self.shop.language = "de"
        self.shop.contact_email = "shop@example.test"
        self.shop.save()
        self.order(**{})  # No choice made: the shop's language.
        customer, owner = mail.outbox
        self.assertIn("Vielen Dank", customer.body)
        self.assertIn("Neue Bestellung", owner.subject)
        self.assertIn("20,00 €", customer.body)
        self.assertIn("Deutschland", customer.body)
        response = self.client.post("/api/checkout", ADDRESS, format="json", **FRENCH)
        self.assertEqual(response.json()["detail"], "Votre panier est vide.")


class SharedTextTests(SimpleTestCase):
    def test_every_text_is_translated(self):
        for language in ["de", "fr", "es"]:
            path = Path(settings.BASE_DIR) / "locale" / language / "LC_MESSAGES" / "django.po"
            with path.open("rb") as file:
                missing = [m.id for m in read_po(file) if m.id and (m.fuzzy or not m.string)]
            self.assertEqual(missing, [], language)

    def test_every_carrier_has_a_link(self):
        for code in CARRIERS:
            self.assertIn("123", tracking_link(code, "123"))
        self.assertEqual(tracking_link("other", "123", "https://x.test"), "https://x.test")

    def test_french_and_spanish_lists(self):
        french = "Référence;Désignation;Prix d'achat;Prix TTC;Quantité;Catégorie\nA1;Vis;1,00;2,50;8;Quincaillerie"
        spanish = "Código;Artículo;Coste;PVP;Existencias;Familia\nA1;Tornillo;1,00;2,50;8;Ferretería"
        for text in [french, spanish]:
            row = ProductList.read(text.encode()).check()[0]
            self.assertEqual((row.sku, str(row.values["price"]), row.values["stock"]), ("A1", "2.50", 8))
            self.assertIn("category", row.values)
