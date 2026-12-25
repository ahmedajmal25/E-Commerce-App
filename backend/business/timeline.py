"""What happened to an order, and who did it."""

from .models import OrderEvent

Kind = OrderEvent.Kind


def record(order, kind, by=None, text="", **data):
    """`by` is the member of staff, or None for the customer and the system."""
    return OrderEvent.objects.create(order=order, kind=kind, by=by, text=text, data=data)
