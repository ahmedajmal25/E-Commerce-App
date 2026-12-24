from django.core.management.base import BaseCommand
from django.utils import timezone

from store.checkout import PAYMENT_WINDOW, PaymentUnavailable, refresh_payment
from store.models import Order


class Command(BaseCommand):
    help = "Close abandoned checkouts and return their stock. Run it every few minutes."

    def handle(self, *args, **options):
        cutoff = timezone.now() - PAYMENT_WINDOW
        for order in Order.objects.filter(status=Order.Status.PENDING, created_at__lt=cutoff):
            try:
                refresh_payment(order, abandon=True)
            except PaymentUnavailable:
                self.stderr.write(f"{order.number}: couldn't reach Stripe, will retry next time.")
                continue
            order.refresh_from_db()
            self.stdout.write(f"{order.number}: {order.get_status_display()}")
