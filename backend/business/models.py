from django.conf import settings
from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from .access import Role

STAFF_ROLES = [(role.value, role.label) for role in (Role.MANAGER, Role.HELPER)]


# --- Staff ----------------------------------------------------------------


class StaffMember(models.Model):
    shop = models.ForeignKey("store.Shop", models.CASCADE, related_name="staff")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.CASCADE, related_name="shop_jobs")
    role = models.CharField(max_length=10, choices=STAFF_ROLES)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["pk"]
        constraints = [
            models.UniqueConstraint(fields=["shop", "user"], name="one_job_per_shop"),
        ]


class Invitation(models.Model):
    """Deleted once accepted, so each link works once."""

    shop = models.ForeignKey("store.Shop", models.CASCADE, related_name="invitations")
    email = models.EmailField()
    role = models.CharField(max_length=10, choices=STAFF_ROLES)
    sent_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["pk"]
        constraints = [
            models.UniqueConstraint(fields=["shop", "email"], name="one_invitation_per_email"),
        ]


# --- Customers ------------------------------------------------------------


class Customer(models.Model):
    """What a shop writes down about someone. Everything else comes from their
    orders, which are matched by email. Rows are made when they're first shown."""

    shop = models.ForeignKey("store.Shop", models.CASCADE, related_name="customers")
    email = models.EmailField()  # In lowercase.
    note = models.TextField(max_length=5000, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["shop", "email"], name="one_customer_per_email"),
        ]


# --- Orders ---------------------------------------------------------------


class OrderEvent(models.Model):
    """One line in an order's timeline."""

    class Kind(models.TextChoices):
        PLACED = "placed", _("Order placed")
        PAID = "paid", _("Paid")
        SHIPPED = "shipped", _("Shipped")
        DELIVERED = "delivered", _("Delivered")
        CANCELLED = "cancelled", _("Cancelled")
        EXPIRED = "expired", _("Never paid, so it was closed")
        REFUNDED = "refunded", _("Refunded")
        RETURNED = "returned", _("Returned")
        NOTE = "note", _("Note")
        ERASED = "erased", _("Customer's data erased")

    order = models.ForeignKey("store.Order", models.CASCADE, related_name="events")
    kind = models.CharField(max_length=20, choices=Kind)
    # Empty when the customer or the system did it.
    by = models.ForeignKey(
        settings.AUTH_USER_MODEL, models.SET_NULL, null=True, blank=True, related_name="+"
    )
    text = models.TextField(max_length=2000, blank=True)
    data = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["created_at", "pk"]


class OfflineSale(models.Model):
    """Marks an order that staff entered by hand."""

    class Place(models.TextChoices):
        SHOP = "shop", _("In the shop")
        PHONE = "phone", _("By phone")

    order = models.OneToOneField("store.Order", models.CASCADE, related_name="offline_sale")
    place = models.CharField(max_length=5, choices=Place)
    phone = models.CharField(max_length=40, blank=True)


class Submission(models.Model):
    """Remembers a form that was sent, so a double click doesn't count twice."""

    shop = models.ForeignKey("store.Shop", models.CASCADE, related_name="+")
    key = models.CharField(max_length=60)
    result = models.CharField(max_length=60, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["shop", "key"], name="submitted_once"),
        ]


# --- Stock ----------------------------------------------------------------


class StockChange(models.Model):
    class Reason(models.TextChoices):
        SALE = "sale", _("Sale")
        CANCELLED = "cancelled", _("Order cancelled")
        RETURN = "return", _("Return")
        DELIVERY = "delivery", _("Delivery received")
        CORRECTION = "correction", _("Correction")
        COUNT = "count", _("Stocktaking")
        LIST = "list", _("Product list")
        NEW = "new", _("New product")

    shop = models.ForeignKey("store.Shop", models.CASCADE, related_name="stock_changes")
    product = models.ForeignKey(
        "store.Product", models.SET_NULL, null=True, related_name="stock_changes"
    )
    product_name = models.CharField(max_length=265)  # Stays when the product is deleted.
    change = models.IntegerField()
    stock_after = models.PositiveIntegerField()
    reason = models.CharField(max_length=10, choices=Reason)
    order = models.ForeignKey("store.Order", models.SET_NULL, null=True, related_name="+")
    # Empty when a customer or the system caused it.
    by = models.ForeignKey(settings.AUTH_USER_MODEL, models.SET_NULL, null=True, related_name="+")
    note = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [models.Index(fields=["shop", "-created_at"], name="stock_history")]


class StockSettings(models.Model):
    shop = models.OneToOneField("store.Shop", models.CASCADE, related_name="stock_settings")
    low_stock_level = models.PositiveIntegerField(default=5)
    low_stock_email = models.BooleanField(default=True)
    # What the last email was about, so it's only repeated when something is new.
    emailed_products = models.JSONField(default=list, editable=False)
    emailed_on = models.DateField(null=True, editable=False)

    @classmethod
    def of(cls, shop):
        """The shop's settings, or the defaults if it never changed them."""
        return cls.objects.filter(shop=shop).first() or cls(shop=shop)
