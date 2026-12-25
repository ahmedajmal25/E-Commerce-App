from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from store.models import Shop
from store.product_list import ProductList, save_products
from store.tables import BadFile


class Command(BaseCommand):
    help = "Import products into a shop from an Excel or CSV file."

    def add_arguments(self, parser):
        parser.add_argument("shop", help="The shop's address, such as shopmind")
        parser.add_argument("file", type=Path)
        parser.add_argument("--check", action="store_true", help="Report problems, save nothing.")

    def handle(self, shop, file, check, **options):
        try:
            shop = Shop.objects.get(slug=shop)
            products = ProductList.read(file.read_bytes(), file.name, shop.list_columns)
            rows = products.check(shop)
        except (Shop.DoesNotExist, BadFile, OSError) as error:
            raise CommandError(str(error))
        if missing := products.missing_fields():
            raise CommandError(f"No column looks like the {' or '.join(missing)}.")
        bad = [row for row in rows if row.errors]
        for row in bad:
            self.stderr.write(f"Line {row.line}: {'; '.join(row.errors)}")
        if check:
            self.stdout.write(f"{len(rows) - len(bad)} ready, {len(bad)} with problems.")
            return
        created, updated, _ = save_products(shop, rows)
        self.stdout.write(f"{created} added, {updated} updated, {len(bad)} skipped.")
