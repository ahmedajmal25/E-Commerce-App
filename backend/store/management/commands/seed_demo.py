from pathlib import Path

from django.core.management.base import BaseCommand
from django.db import connection, transaction

from store.models import Shop
from store.product_list import ProductList, save_products

DEMO_CSV = Path(__file__).parents[2] / "sample_data" / "demo-shop.csv"


class Command(BaseCommand):
    help = "For a public demo: an open shop with photos, unless it already exists."

    def handle(self, *args, **options):
        self.close_data_api()
        shop = Shop.objects.filter(slug="linden-market").first()
        if shop:
            changed = self.update_photos(shop)
            self.stdout.write(f"The demo shop already exists. Photos changed: {changed}.")
            return
        with transaction.atomic():
            shop = Shop.objects.create(
                name="Linden Market",
                slug="linden-market",
                is_published=True,
                plan=Shop.Plan.COMPLIMENTARY,
                tagline="A little of everything",
                description="A made-up shop that shows what ShopMind can do.",
                announcement="Demo shop: nothing is sold or delivered. Please don't enter real details.",
                contact_email="hello@example.com",
                returns_policy="This is a demo, so there is nothing to send back.",
                shipping_fee="4.90",
                free_shipping_over=50,
                accepts_pay_on_delivery=True,
                tax_rate=19,
                reduced_tax_rate=7,
                prices_include_tax=True,
            )
            products = ProductList.read(DEMO_CSV.read_bytes())
            created, *_ = save_products(shop, products.check(shop))
        self.stdout.write(self.style.SUCCESS(f"Created {shop} with {created} products."))

    def update_photos(self, shop):
        changed = 0
        for row in ProductList.read(DEMO_CSV.read_bytes()).check(shop):
            sku, photo = row.values["sku"], row.values["image_url"]
            changed += shop.products.filter(sku=sku).exclude(image_url=photo).update(image_url=photo)
        return changed

    def close_data_api(self):
        """Supabase also offers the tables on a web address of its own. We don't use it."""
        if connection.vendor != "postgresql":
            return
        with connection.cursor() as cursor:
            cursor.execute("SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')")
            for (role,) in cursor.fetchall():
                cursor.execute(f"REVOKE ALL ON SCHEMA public FROM {role}")
                cursor.execute(f"REVOKE ALL ON ALL TABLES IN SCHEMA public FROM {role}")
