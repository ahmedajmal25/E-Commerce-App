from django.core.management.base import BaseCommand

from store.admin import SAMPLE_CSV
from store.csv_import import read_products, save_products
from store.models import Shop


class Command(BaseCommand):
    help = "Create the shop with sample products, unless a shop already exists."

    def handle(self, *args, **options):
        if Shop.objects.exists():
            self.stdout.write("A shop already exists, so nothing was changed.")
            return
        shop = Shop.objects.create(
            name="ShopMind",
            slug="shopmind",
            tagline="Find the Perfect Product for Every Occasion",
            description="Discover a curated selection of high-quality products designed to fit your lifestyle.",
            tax_rate=5,
        )
        created, _ = save_products(shop, read_products(shop, SAMPLE_CSV.read_text()))
        self.stdout.write(self.style.SUCCESS(f"Created {shop} with {created} products."))
