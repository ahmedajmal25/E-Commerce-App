"""The numbers in the platform admin."""

from datetime import timedelta
from decimal import Decimal

from django.conf import settings
from django.db.models import Count, Exists, OuterRef, Sum
from django.utils import timezone

from store.models import Order, Product, Shop
from store.pricing import money

Plan = Shop.Plan
ENDING_SOON = timedelta(days=7)
NEW = timedelta(days=30)
SETUP_PERIOD = timedelta(days=90)
SLOW_TO_SHIP = timedelta(days=5)


def overview():
    now = timezone.now()
    shops = Shop.objects.all()
    plans = dict(shops.order_by().values_list("plan").annotate(Count("pk")))
    ended = shops.filter(plan=Plan.TRIALING, trial_ends_at__lte=now).count()
    price = Decimal(settings.PLAN_PRICE)
    ending = shops.filter(
        plan=Plan.TRIALING, trial_ends_at__gt=now, trial_ends_at__lte=now + ENDING_SOON
    ).order_by("trial_ends_at")
    unpaid = shops.filter(plan=Plan.PAST_DUE).order_by("name")
    return {
        "shops": sum(plans.values()),
        "plans": {
            "active": plans.get(Plan.ACTIVE, 0),
            "trialing": plans.get(Plan.TRIALING, 0) - ended,
            "trial_ended": ended,
            "past_due": plans.get(Plan.PAST_DUE, 0),
            "cancelled": plans.get(Plan.CANCELLED, 0),
            "complimentary": plans.get(Plan.COMPLIMENTARY, 0),
        },
        "currency": settings.PLAN_CURRENCY,
        "monthly_income": str(money(price * plans.get(Plan.ACTIVE, 0))),
        "unpaid_income": str(money(price * plans.get(Plan.PAST_DUE, 0))),
        "new_shops": shops.filter(created_at__gte=now - NEW).count(),
        "new_shops_before": shops.filter(
            created_at__gte=now - 2 * NEW, created_at__lt=now - NEW
        ).count(),
        "trials_ending": list(ending.values("id", "name", "trial_ends_at")[:20]),
        "failed_payments": list(unpaid.values("id", "name")[:20]),
        "setup": setup_steps(now),
    }


def setup_steps(now):
    """How far the shops of the last 90 days got, and at which step they stopped."""
    shops = Shop.objects.filter(owner__isnull=False, created_at__gte=now - SETUP_PERIOD).annotate(
        has_products=Exists(Product.objects.filter(shop=OuterRef("pk"))),
        has_orders=Exists(real_orders().filter(shop=OuterRef("pk"))),
    )
    steps = {
        "products": lambda shop: shop.has_products,
        "payments": can_be_paid,
        "published": lambda shop: shop.is_published,
        "first_order": lambda shop: shop.has_orders,
    }
    remaining = list(shops)
    result = [{"step": "created", "reached": len(remaining), "stopped_here": 0}]
    for step, is_done in steps.items():
        done = [shop for shop in remaining if is_done(shop)]
        result[-1]["stopped_here"] = len(remaining) - len(done)
        result.append({"step": step, "reached": len(done), "stopped_here": 0})
        remaining = done
    return result


def can_be_paid(shop):
    return shop.stripe_ready or shop.accepts_pay_on_delivery or settings.DEMO_PAYMENTS


def real_orders():
    """Without checkouts that were never paid."""
    return Order.objects.exclude(status="pending").exclude(status="cancelled", paid_at=None)


def shop_figures(shop):
    products = shop.products.all()
    orders = real_orders().filter(shop=shop)
    recent = orders.filter(
        created_at__gte=timezone.now() - NEW, refunded_at=None
    ).exclude(status="cancelled")
    return {
        "products": products.count(),
        "hidden_products": products.filter(is_active=False).count(),
        "sold_out_products": products.filter(is_active=True, stock=0).count(),
        "orders": orders.count(),
        "recent_orders": recent.count(),
        "recent_revenue": str(money(recent.aggregate(sum=Sum("total"))["sum"] or 0)),
        "currency": shop.currency,
    }


def problems(shop):
    """What keeps this shop from selling, most serious first."""
    waiting = shop.orders.filter(
        status__in=["paid", "confirmed"], created_at__lt=timezone.now() - SLOW_TO_SHIP
    )
    found = {
        "suspended": hasattr(shop, "suspension"),
        "past_due": shop.plan == Plan.PAST_DUE,
        "plan_ended": not shop.plan_is_current,
        "no_products": not shop.products.filter(is_active=True).exists(),
        "no_payment": not can_be_paid(shop),
        "stripe_unfinished": bool(shop.stripe_account_id) and not shop.stripe_ready,
        "unpublished": not shop.is_published,
        "slow_to_ship": waiting.exists(),
        "no_contact": not shop.contact_email,
    }
    return [code for code, applies in found.items() if applies]
