from django.core.management.base import BaseCommand

from store.manage_views import SAMPLE_CSV
from store.models import Shop
from store.product_list import ProductList, save_products


class Command(BaseCommand):
    help = "Create a demo shop with sample products, unless a shop already exists."

    def handle(self, *args, **options):
        if Shop.objects.exists():
            self.stdout.write("A shop already exists, so nothing was changed.")
            return
        shop = Shop.objects.create(
            name="ShopMind",
            slug="demo",
            is_published=True,
            plan=Shop.Plan.COMPLIMENTARY,
            tagline="Find the Perfect Product for Every Occasion",
            description="Discover a curated selection of high-quality products designed to fit your lifestyle.",
            announcement="Free shipping on orders over $75",
            contact_email="hello@example.com",
            returns_policy="Send anything back within 30 days, unused, for a full refund.",
            shipping_fee="4.90",
            free_shipping_over=75,
            accepts_pay_on_delivery=True,
            tax_rate=5,
        )
        products = ProductList.read(SAMPLE_CSV.read_bytes())
        created, *_ = save_products(shop, products.check(shop))
        self.stdout.write(self.style.SUCCESS(f"Created {shop} with {created} products."))
