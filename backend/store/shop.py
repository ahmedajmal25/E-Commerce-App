"""Working out which shop a request is for."""

from django.core import signing
from django.http import Http404
from django.utils.translation import gettext as _

from .models import Shop

PREVIEW_SALT = "shop-preview"
PREVIEW_SECONDS = 60 * 60 * 24


def preview_token(shop):
    return signing.dumps(shop.slug, salt=PREVIEW_SALT)


def is_previewing(request, shop):
    token = request.headers.get("X-Shop-Preview", "")
    try:
        return bool(token) and shop.slug == signing.loads(
            token, salt=PREVIEW_SALT, max_age=PREVIEW_SECONDS
        )
    except signing.BadSignature:
        return False


def find_shop(request):
    """The shop named by the X-Shop header, which Next.js sets from the subdomain.

    None on the platform's own pages. It may be unpublished or suspended.
    """
    slug = request.headers.get("X-Shop", "")
    return Shop.objects.select_related("suspension").filter(slug=slug).first() if slug else None


def get_shop_for_customers(request):
    """For what follows a sale. Someone who ordered keeps reaching it, and the legal
    pages, when the shop is suspended or closed."""
    shop = find_shop(request)
    if shop and shop.orders.exists():
        return shop
    return get_current_shop(request)


def get_current_shop(request):
    shop = find_shop(request)
    if shop is None or not (shop.is_open or is_previewing(request, shop)):
        raise Http404(_("There is no shop at this address."))
    return shop
