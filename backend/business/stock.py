"""The only place that changes stock, so that every change is in the history.

All of these must run inside a transaction.
"""

from django.db.models import F

from store.models import Product

from .models import StockChange, StockSettings

Reason = StockChange.Reason


def note_change(product, change, reason, *, by=None, order=None, note=""):
    """A history line for a product that already has its new stock."""
    return StockChange(
        shop_id=product.shop_id, product=product, product_name=str(product), change=change,
        stock_after=product.stock, reason=reason, by=by, order=order, note=note,
    )  # fmt: skip


def lock_products(product_ids):
    """{id: product}. Always locked in the same order, so two requests can't block each other."""
    locked = Product.objects.select_for_update().filter(pk__in=product_ids).order_by("pk")
    return {product.pk: product for product in locked}


def move(product, change, reason, **details):
    """Change a locked product's stock. It never goes below zero."""
    change = max(change, -product.stock)
    if not change:
        return
    product.stock += change
    product.save(update_fields=["stock"])
    note_change(product, change, reason, **details).save()


def take_stock(order, by=None):
    """Set aside what was ordered. Checkout has already checked that there is enough."""
    move_items(order.items.all(), -1, Reason.SALE, order=order, by=by)


def return_stock(items, reason, order=None, by=None):
    """Put items back. Each needs a `product_id` and a `quantity`."""
    move_items(items, 1, reason, order=order, by=by)


def move_items(items, direction, reason, **details):
    items = [item for item in items if item.product_id]
    products = lock_products({item.product_id for item in items})
    for item in items:
        if product := products.get(item.product_id):
            move(product, direction * item.quantity, reason, **details)


def note_edit(product, before, by):
    """After someone typed a new number into the product's own page."""
    if product.stock != before:
        note_change(product, product.stock - before, Reason.CORRECTION, by=by).save()


def note_new(products, by):
    note_many(((product, product.stock) for product in products), Reason.NEW, by)


def note_list(products, before, by):
    """After a product list was saved. `before` is {product id: old stock}."""
    note_many(((p, p.stock - before[p.pk]) for p in products), Reason.LIST, by)


def note_many(changes, reason, by):
    lines = [note_change(product, change, reason, by=by) for product, change in changes if change]
    StockChange.objects.bulk_create(lines, batch_size=500)


def low_stock(shop):
    level = StockSettings.of(shop).low_stock_level
    return shop.products.filter(is_active=True, stock__lte=level).order_by(F("stock"), "name", "pk")
