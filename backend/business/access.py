"""Who may do what, and in which shop."""

from django.db import models
from django.utils.translation import gettext_lazy as _
from rest_framework.exceptions import PermissionDenied

from store.models import Shop

SESSION_KEY = "managed_shop"


class Role(models.TextChoices):
    """From most to least powerful. Each may do everything the ones below it may."""

    OWNER = "owner", _("Owner")
    # Everything except billing, payments, staff and closing the shop.
    MANAGER = "manager", _("Manager")
    # Orders, stock and customers, without revenue.
    HELPER = "helper", _("Helper")

    def includes(self, other):
        order = list(Role)
        return order.index(self) <= order.index(Role(other))


def shops_for(user):
    """[(shop, role)] for every shop this person owns or works for, their own first."""
    if not user.is_authenticated:
        return []
    own = [(shop, Role.OWNER) for shop in Shop.objects.filter(owner=user)]
    jobs = user.shop_jobs.select_related("shop").order_by("shop__name", "pk")
    return own + [(job.shop, Role(job.role)) for job in jobs if job.shop.owner_id != user.pk]


def current_shop(request):
    """(shop, role) for the shop being managed, or (None, None).

    Looked up on every request, so someone who is removed is out at once.
    """
    shops = shops_for(request.user)
    chosen = request.session.get(SESSION_KEY)
    for shop, role in shops:
        if shop.pk == chosen:
            return shop, role
    return shops[0] if shops else (None, None)


def work_on(request, shop):
    request.session[SESSION_KEY] = shop.pk


def require(role, needed, message=None):
    if not role.includes(needed):
        raise PermissionDenied(message or _("Your role in this shop doesn't allow this."))


def needed_role(open_to, method):
    """`open_to` is a role, or {method: role}. Methods left out are for the owner."""
    if isinstance(open_to, dict):
        return open_to.get("GET" if method == "HEAD" else method, Role.OWNER)
    return open_to
