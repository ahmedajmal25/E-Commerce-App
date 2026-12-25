"""A shop's customers: everyone who ordered, matched by email.

What must stay on an order after someone asks to be erased follows from the rules
for invoices (GDPR Art. 17(3)(b) with, in Germany, § 147 AO and § 14b UStG): who
bought what, when, and for how much. Email, phone and notes aren't part of that.
"""

from django.db import transaction
from django.db.models import Count, F, Max, Q, Sum
from django.db.models.functions import Lower
from django.utils.translation import gettext as _
from rest_framework.exceptions import ValidationError

from aftersales.models import Refund, ReturnRequest
from aftersales.returns import OPEN as OPEN_RETURNS
from store.models import Cart, Order, Review, StockAlert, WishlistItem
from store.pricing import money

from .models import Customer, OfflineSale, OrderEvent
from .timeline import record

Status = Order.Status
PAID = Q(paid_at__isnull=False, refunded_at=None)
SORTING = {
    "name": [F("sort_name").asc(), "key"],
    "orders": [F("orders").desc(), "key"],
    "spent": ["key"],  # Sorted after the refunds are taken off.
    "last_order": [F("last_order").desc(), "key"],
}


def placed_orders(shop):
    """Without checkouts that were never finished. `key` is who ordered."""
    unfinished = Q(status=Status.PENDING) | Q(
        status=Status.CANCELLED, payment_method=Order.Payment.CARD, paid_at=None
    )
    return shop.orders.exclude(unfinished).exclude(email="").annotate(key=Lower("email")).order_by()


def list_customers(shop, query="", sort="last_order"):
    orders = placed_orders(shop)
    if query := query.strip():
        matching = orders.filter(
            Q(email__icontains=query)
            | Q(full_name__icontains=query)
            | Q(offline_sale__phone__icontains=query)
        )
        orders = orders.filter(key__in=matching.values("key"))
    rows = orders.values("key").annotate(
        orders=Count("pk", filter=~Q(status=Status.CANCELLED)),
        spent=Sum("total", filter=PAID),
        last_order=Max("created_at"),
        sort_name=Max(Lower("full_name")),
    )
    rows = list(rows.order_by(*SORTING.get(sort, SORTING["last_order"])))
    # Refunds of part of an order. Fully refunded orders aren't counted at all.
    refunds = dict(
        Refund.objects.filter(order__shop=shop, order__paid_at__isnull=False, order__refunded_at=None)
        .annotate(key=Lower("order__email"))
        .values_list("key")
        .annotate(Sum("amount"))
        .order_by()
    )
    for row in rows:
        row["spent"] = money((row["spent"] or 0) - refunds.get(row["key"], 0))
    if sort == "spent":
        rows.sort(key=lambda row: (-row["spent"], row["key"]))
    return rows


def describe(shop, rows, with_money):
    """Adds names, ids and notes to some of the rows from `list_customers`."""
    keys = [row["key"] for row in rows]
    Customer.objects.bulk_create(
        [Customer(shop=shop, email=key) for key in keys], ignore_conflicts=True
    )
    customers = {c.email: c for c in Customer.objects.filter(shop=shop, email__in=keys)}
    named = placed_orders(shop).filter(key__in=keys).exclude(full_name="")
    names = dict(named.order_by("created_at", "pk").values_list("key", "full_name"))  # Last wins.
    return [
        {
            "id": customers[row["key"]].pk,
            "email": row["key"],
            "name": names.get(row["key"], ""),
            "orders": row["orders"],
            "total_spent": str(row["spent"]) if with_money else None,
            "last_order": row["last_order"],
            "note": customers[row["key"]].note,
        }
        for row in rows
    ]


def orders_of(customer):
    """All of them, unfinished checkouts included."""
    return customer.shop.orders.filter(email__iexact=customer.email)


def in_this_shop(customer):
    """What the account with this email left in the shop, as one queryset per kind."""
    shop, email = customer.shop, customer.email
    return {
        "reviews": Review.objects.filter(product__shop=shop, user__email=email),
        "wishlist": WishlistItem.objects.filter(product__shop=shop, user__email=email),
        "stock_alerts": StockAlert.objects.filter(product__shop=shop, email__iexact=email),
        "carts": Cart.objects.filter(shop=shop, user__email=email),
    }


def export_person(customer):
    """Everything the shop holds about one person, for a request under GDPR Art. 15."""
    orders = orders_of(customer).select_related("offline_sale").prefetch_related("items", "events")
    left = in_this_shop(customer)
    return {
        "shop": customer.shop.name,
        "email": customer.email,
        "note": customer.note,
        "orders": [
            {
                "number": order.number,
                "status": order.status,
                "payment_method": order.payment_method,
                "created_at": order.created_at,
                "paid_at": order.paid_at,
                "shipped_at": order.shipped_at,
                "refunded_at": order.refunded_at,
                "language": order.language,
                "email": order.email,
                "name": order.full_name,
                "phone": order.offline_sale.phone if hasattr(order, "offline_sale") else "",
                "address": order.address,
                "postal_code": order.postal_code,
                "city": order.city,
                "country": order.country,
                "carrier": order.carrier_name,
                "tracking_number": order.tracking_number,
                "customer_note": order.note,
                "shop_notes": [e.text for e in order.events.all() if e.kind == OrderEvent.Kind.NOTE],
                "items": [
                    {"name": i.name, "price": str(i.price), "quantity": i.quantity}
                    for i in order.items.all()
                ],
                "subtotal": str(order.subtotal),
                "discount": str(order.discount),
                "shipping": str(order.shipping),
                "tax": str(order.tax),
                "total": str(order.total),
                "currency": order.currency,
            }
            for order in orders
        ],
        "returns": list(
            ReturnRequest.objects.filter(order__in=orders_of(customer)).values(
                "name", "email", "comment", "message", "reason", "status", "created_at"
            )
        ),
        "reviews": list(
            left["reviews"].values("rating", "content", "created_at", product_name=F("product__name"))
        ),
        "wishlist": list(left["wishlist"].values("created_at", product_name=F("product__name"))),
        "stock_alerts": list(
            left["stock_alerts"].values("created_at", product_name=F("product__name"))
        ),
        "cart": list(
            left["carts"].exclude(items=None)
            .values(product_name=F("items__product__name"), quantity=F("items__quantity"))
        ),
    }  # fmt: skip


@transaction.atomic
def erase(customer, by):
    """Forget a person, except what the shop's books need. See the top of this file."""
    orders = list(orders_of(customer).select_for_update().order_by("pk"))
    waiting = set(
        ReturnRequest.objects.filter(order__in=orders, status__in=OPEN_RETURNS).values_list("order_id", flat=True)
    )
    open_orders = [order.number for order in orders if is_open(order) or order.pk in waiting]
    if open_orders:
        raise ValidationError(
            {
                "detail": _("Finish or cancel these orders first: %(numbers)s")
                % {"numbers": ", ".join(open_orders[:5])}
            }
        )
    for order in orders:
        order.user = None
        order.email = order.note = order.tracking_number = order.tracking_url = ""
        if not order.paid_at:  # Nothing was sold, so there is nothing to keep.
            order.full_name = order.address = order.postal_code = order.city = ""
        order.save()
        order.events.filter(kind=OrderEvent.Kind.NOTE).delete()
        order.events.filter(kind=OrderEvent.Kind.SHIPPED).update(data={})  # The tracking number.
        record(order, OrderEvent.Kind.ERASED, by)
    OfflineSale.objects.filter(order__in=orders).update(phone="")
    ReturnRequest.objects.filter(order__in=orders).update(email="", comment="")
    for things in in_this_shop(customer).values():
        things.delete()
    customer.delete()


def is_open(order):
    """Something still has to be sent or paid."""
    if order.status == Status.CANCELLED:
        return False
    return order.status in {Status.PENDING, Status.PAID, Status.CONFIRMED} or not order.paid_at
