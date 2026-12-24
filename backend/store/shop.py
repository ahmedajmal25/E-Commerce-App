from django.http import Http404

from .models import Shop


def get_current_shop(request=None):
    """The shop this request is for.

    There is one shop today. When more arrive, pick it from the request's
    hostname here; everything else already filters by shop.
    """
    shop = Shop.objects.order_by("pk").first()
    if shop is None:
        raise Http404("No shop has been set up yet.")
    return shop
