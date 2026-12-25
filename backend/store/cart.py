from django.db import transaction
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError

from .models import Cart, CartItem
from .shop import find_shop, get_current_shop

SESSION_KEY = "cart_id"


def find_cart(request):
    """The visitor's cart, or None if they haven't added anything yet."""
    shop = find_shop(request)
    if shop is None:  # The platform's own pages have no cart.
        return None
    if request.user.is_authenticated:
        return Cart.objects.filter(shop=shop, user=request.user).first()
    cart_id = request.session.get(SESSION_KEY)
    return cart_id and Cart.objects.filter(pk=cart_id, shop=shop, user=None).first()


def get_or_create_cart(request):
    shop = get_current_shop(request)
    if request.user.is_authenticated:
        return Cart.objects.get_or_create(shop=shop, user=request.user)[0]
    cart = find_cart(request)
    if cart is None:
        cart = Cart.objects.create(shop=shop)
        request.session[SESSION_KEY] = cart.pk
    return cart


def check_stock(product, quantity):
    if not product.is_active:
        raise ValidationError({"detail": _("%(product)s is no longer available.") % {"product": product.name}})
    if product.stock == 0:
        raise ValidationError({"detail": _("%(product)s is out of stock.") % {"product": product.name}})
    if quantity > product.stock:
        message = _("Only %(stock)s of %(product)s left in stock.")
        raise ValidationError(
            {"detail": message % {"stock": product.stock, "product": product.name}}
        )


@transaction.atomic
def add_to_cart(cart, product, quantity):
    # Lock the cart so two quick clicks don't lose one of the additions.
    Cart.objects.select_for_update().get(pk=cart.pk)
    item = CartItem.objects.filter(cart=cart, product=product).first()
    wanted = quantity + (item.quantity if item else 0)
    check_stock(product, wanted)
    CartItem.objects.update_or_create(cart=cart, product=product, defaults={"quantity": wanted})


@transaction.atomic
def merge_guest_cart(guest_cart, user):
    """Move a guest's items into their account's cart after they sign in."""
    cart, _created = Cart.objects.get_or_create(shop=guest_cart.shop, user=user)
    for item in guest_cart.items.select_related("product"):
        existing = cart.items.filter(product=item.product).first()
        wanted = item.quantity + (existing.quantity if existing else 0)
        quantity = min(wanted, item.product.stock)
        if quantity > 0:
            CartItem.objects.update_or_create(
                cart=cart, product=item.product, defaults={"quantity": quantity}
            )
    if guest_cart.discount_id and not cart.discount_id:
        cart.discount = guest_cart.discount
        cart.save(update_fields=["discount"])
    guest_cart.delete()
