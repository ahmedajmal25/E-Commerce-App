from django.core.management.base import BaseCommand

from operations.health import recorded_run
from store import jobs


class Command(BaseCommand):
    help = "Release abandoned checkouts and send due emails. Run it every few minutes."

    def handle(self, *args, **options):
        with recorded_run():
            jobs.run_all()
