from django.core.management.base import BaseCommand

from store import jobs


class Command(BaseCommand):
    help = "Release abandoned checkouts and send due emails. Run it every few minutes."

    def handle(self, *args, **options):
        jobs.run_all()
