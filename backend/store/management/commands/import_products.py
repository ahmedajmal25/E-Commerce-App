from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from store.csv_import import BadFile, decode, read_products, save_products
from store.models import Shop


class Command(BaseCommand):
    help = "Import products into a shop from a CSV file."

    def add_arguments(self, parser):
        parser.add_argument("shop", help="The shop's address, such as shopmind")
        parser.add_argument("file", type=Path)
        parser.add_argument("--check", action="store_true", help="Report problems, save nothing.")

    def handle(self, shop, file, check, **options):
        try:
            shop = Shop.objects.get(slug=shop)
            rows = read_products(shop, decode(file.read_bytes()))
        except (Shop.DoesNotExist, BadFile, OSError) as error:
            raise CommandError(str(error))
        bad = [row for row in rows if row.errors]
        for row in bad:
            self.stderr.write(f"Line {row.line}: {'; '.join(row.errors)}")
        if check:
            self.stdout.write(f"{len(rows) - len(bad)} ready, {len(bad)} with problems.")
            return
        created, updated = save_products(shop, rows)
        self.stdout.write(f"{created} added, {updated} updated, {len(bad)} skipped.")
