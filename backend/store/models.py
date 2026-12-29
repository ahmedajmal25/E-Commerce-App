import re
import secrets
from datetime import timedelta
from decimal import Decimal
from urllib.parse import urlsplit

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.text import slugify
from django.utils.translation import gettext as _, gettext_lazy

from business import texts

from .formats import money_text
from .pricing import CENT
from .unit_price import ContentUnit, unit_price
from .shipping import carrier_name, tracking_link, validate_countries, validate_country

TRIAL = timedelta(days=14)
# Starts the code we make up for a product whose list has no codes.
AUTO_SKU = "auto-"

# Addresses the platform needs for itself, or that could be used to impersonate it.
RESERVED_SLUGS = {
    "account", "admin", "api", "app", "assets", "billing", "blog", "dashboard", "docs", "help",
    "login", "mail", "media", "pay", "payments", "root", "secure", "shop", "shopmind-support",
    "signup", "static", "status", "store", "support", "www",
}


def unique_slug(queryset, name, max_length=200):
    """A slug for `name` that isn't used in `queryset` yet."""
    base = slugify(name)[: max_length - 8] or "item"
    slug, n = base, 2
    while queryset.filter(slug=slug).exists():
        slug, n = f"{base}-{n}", n + 1
    return slug


def validate_image_url(value):
    if not value.startswith(("https://", "http://")) and not (
        value.startswith("/") and not value.startswith("//")
    ):
        raise ValidationError(_("Use a full https:// address, or a path starting with /."))


def validate_shop_slug(value):
    """The slug is the shop's subdomain, so it has to be a valid hostname part."""
    if not re.fullmatch(r"[a-z0-9]([a-z0-9-]{1,38})[a-z0-9]", value) or "--" in value:
        raise ValidationError(_("Use 3 to 40 lowercase letters, numbers or single hyphens."))
    if value in RESERVED_SLUGS:
        raise ValidationError(_("This address is reserved. Please choose another."))


def validate_color(value):
    if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
        raise ValidationError(_("Use a color like #1f6f54."))


def trial_end():
    return timezone.now() + TRIAL


class Shop(models.Model):
    class Currency(models.TextChoices):
        EUR = "EUR", "Euro"
        USD = "USD", "US dollar"
        GBP = "GBP", "British pound"

    class Theme(models.TextChoices):
        """How the storefront is laid out. Each suits a different kind of list."""

        CATALOGUE = "catalogue", "Catalogue"  # Many products, few photos: compact rows.
        SHELF = "shelf", "Shelf"  # The all-rounder: an even grid.
        SHOWCASE = "showcase", "Showcase"  # A few products with good photos, shown large.

    class Plan(models.TextChoices):
        COMPLIMENTARY = "complimentary", gettext_lazy("Complimentary")
        TRIALING = "trialing", gettext_lazy("Free trial")
        ACTIVE = "active", gettext_lazy("Active")
        PAST_DUE = "past_due", gettext_lazy("Payment overdue")
        CANCELLED = "cancelled", gettext_lazy("Cancelled")

    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL, models.PROTECT, null=True, blank=True, related_name="shop"
    )
    name = models.CharField(max_length=60)
    slug = models.SlugField(
        max_length=40, unique=True, validators=[validate_shop_slug],
        help_text="The shop's web address. Changing it breaks existing links.",
    )
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now, editable=False)
    tagline = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    logo = models.ImageField(upload_to="logos/", blank=True)
    accent = models.CharField(max_length=7, default="#1f6f54", validators=[validate_color])
    theme = models.CharField(max_length=10, choices=Theme, default=Theme.SHELF)
    announcement = models.CharField(max_length=140, blank=True)
    contact_email = models.EmailField(blank=True)
    returns_policy = models.TextField(blank=True)
    currency = models.CharField(max_length=3, choices=Currency, default=Currency.EUR)
    tax_rate = models.DecimalField(
        "tax rate (%)",
        max_digits=5,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    reduced_tax_rate = models.DecimalField(
        "reduced tax rate (%)",
        max_digits=5,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        help_text="For products such as books and food, if it applies.",
    )
    small_business = models.BooleanField(
        default=False, help_text="Charges no VAT (in Germany: Kleinunternehmer)."
    )
    prices_include_tax = models.BooleanField(
        default=False, help_text="On in the EU and UK, where prices are shown with VAT."
    )
    shipping_fee = models.DecimalField(
        max_digits=8, decimal_places=2, default=0, validators=[MinValueValidator(0)]
    )
    free_shipping_over = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)]
    )

    country = models.CharField(max_length=2, default="DE", validators=[validate_country])
    language = models.CharField(max_length=2, choices=settings.LANGUAGES, default="en")
    # Free shipping is only for the shop's own country.
    ships_abroad_to = models.JSONField(default=list, blank=True, validators=[validate_countries])
    shipping_fee_abroad = models.DecimalField(
        max_digits=8, decimal_places=2, default=0, validators=[MinValueValidator(0)]
    )
    offers_pickup = models.BooleanField(default=False)
    pickup_address = models.CharField(max_length=300, blank=True)
    delivery_days_min = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MaxValueValidator(90)]
    )
    delivery_days_max = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MaxValueValidator(90)]
    )

    accepts_pay_on_delivery = models.BooleanField(default=False)
    stripe_account_id = models.CharField(max_length=255, blank=True)
    stripe_ready = models.BooleanField(default=False, help_text="Stripe allows this account to charge.")

    plan = models.CharField(max_length=15, choices=Plan, default=Plan.TRIALING)
    trial_ends_at = models.DateTimeField(default=trial_end)
    # {field: column header} from the last import, so the next one needs no questions.
    list_columns = models.JSONField(default=dict, blank=True, editable=False)
    trial_reminder_sent = models.BooleanField(default=False)
    stripe_customer_id = models.CharField(max_length=255, blank=True)
    stripe_subscription_id = models.CharField(max_length=255, blank=True)

    def __str__(self):
        return self.name

    @property
    def url(self):
        root = urlsplit(settings.FRONTEND_URL)
        host = settings.SHOP_HOSTS.get(self.slug) or f"{self.slug}.{root.netloc}"
        return f"{root.scheme}://{host}"

    @property
    def ships_to(self):
        return [self.country, *(c for c in self.ships_abroad_to if c != self.country)]

    def vat_rate(self, product):
        """The percentage of VAT on a product."""
        if self.small_business:
            return Decimal(0)
        if product.has_reduced_vat and self.reduced_tax_rate is not None:
            return self.reduced_tax_rate
        return self.tax_rate

    @property
    def plan_is_current(self):
        """An overdue payment keeps the shop open while Stripe retries the card."""
        if self.plan == self.Plan.TRIALING:
            return self.trial_ends_at > timezone.now()
        return self.plan != self.Plan.CANCELLED

    @property
    def is_open(self):
        """Published by its owner, and not suspended by the platform."""
        return self.is_published and not hasattr(self, "suspension")

    @property
    def belongs_to_platform(self):
        """Then it uses the platform's Stripe account. A complimentary shop of
        someone else doesn't, or its customers' money would end up with us."""
        is_ours = self.owner is None or self.owner.is_staff
        return self.plan == self.Plan.COMPLIMENTARY and is_ours

    @property
    def payment_methods(self):
        """How shoppers can pay right now. Empty means checkout is closed."""
        if not (self.is_open and self.plan_is_current):
            return []
        own_account = self.stripe_ready or self.belongs_to_platform
        methods = []
        if settings.DEMO_PAYMENTS or (settings.STRIPE_SECRET_KEY and own_account):
            methods.append("card")
        if self.accepts_pay_on_delivery:
            methods.append("delivery")
        return methods


class Category(models.Model):
    class Icon(models.TextChoices):
        ELECTRONICS = "electronics", "Electronics"
        CLOTHING = "clothing", "Clothing"
        HOME = "home", "Home"
        BOOKS = "books", "Books"
        SPORTS = "sports", "Sports"
        BEAUTY = "beauty", "Beauty"
        OTHER = "other", "Other"

    shop = models.ForeignKey(Shop, models.CASCADE, related_name="categories")
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120, blank=True, help_text="Filled in for you.")
    icon = models.CharField(max_length=20, choices=Icon, default=Icon.OTHER)
    reduced_vat = models.BooleanField("uses the reduced VAT rate", default=False)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"
        constraints = [
            models.UniqueConstraint(fields=["shop", "slug"], name="unique_category_slug"),
            models.UniqueConstraint(fields=["shop", "name"], name="unique_category_name"),
        ]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            others = Category.objects.filter(shop=self.shop)
            self.slug = unique_slug(others, self.name, 120)
        super().save(*args, **kwargs)


class Product(models.Model):
    shop = models.ForeignKey(Shop, models.CASCADE, related_name="products")
    category = models.ForeignKey(Category, models.PROTECT, related_name="products")
    sku = models.CharField("SKU", max_length=64)
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=200, blank=True, help_text="Filled in for you.")
    description = models.TextField(blank=True)
    price = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(CENT)]
    )
    compare_at_price = models.DecimalField(
        "price before sale", max_digits=10, decimal_places=2, null=True, blank=True
    )
    reduced_vat = models.BooleanField(
        "uses the reduced VAT rate", null=True, blank=True, help_text="Empty: like its category."
    )
    # What's in the pack, such as 500 g. Shops must show a price per kg, l or m with it.
    content_amount = models.DecimalField(
        max_digits=10, decimal_places=3, null=True, blank=True,
        validators=[MinValueValidator(Decimal("0.001"))],
    )
    content_unit = models.CharField(max_length=2, choices=ContentUnit, blank=True)
    stock = models.PositiveIntegerField(default=0)
    group = models.CharField(
        max_length=64, blank=True,
        help_text="Products with the same group are shown as one, with a choice of options.",
    )
    option = models.CharField(max_length=60, blank=True, help_text='Such as "Large" or "Blue".')
    image = models.ImageField(upload_to="products/", blank=True)
    image_url = models.CharField(
        max_length=500,
        blank=True,
        validators=[validate_image_url],
        help_text="Used when no image is uploaded.",
    )
    is_active = models.BooleanField("visible in store", default=True)
    # So a product comes back when a later list mentions it again.
    hidden_by_list = models.BooleanField(default=False, editable=False)
    is_featured = models.BooleanField("featured on home page", default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        constraints = [
            models.UniqueConstraint(fields=["shop", "sku"], name="unique_product_sku"),
            models.UniqueConstraint(fields=["shop", "slug"], name="unique_product_slug"),
        ]

    def __str__(self):
        return f"{self.name} ({self.option})" if self.option else self.name

    def clean(self):
        if self.category_id and self.shop_id and self.category.shop_id != self.shop_id:
            raise ValidationError({"category": _("This category belongs to another shop.")})
        if self.compare_at_price is not None and self.compare_at_price <= self.price:
            raise ValidationError({"compare_at_price": _("This should be higher than the price.")})
        if self.group and not self.option:
            raise ValidationError({"option": _("Name this option, because the product is in a group.")})

    def save(self, *args, **kwargs):
        if not self.slug:
            name = f"{self.name} {self.option}".strip()
            self.slug = unique_slug(Product.objects.filter(shop=self.shop), name)
        super().save(*args, **kwargs)

    @property
    def has_reduced_vat(self):
        return self.category.reduced_vat if self.reduced_vat is None else self.reduced_vat

    @property
    def unit_price(self):
        return unit_price(self.price, self.content_amount, self.content_unit)

    @property
    def picture(self):
        return self.image.url if self.image else self.image_url


class ListDraft(models.Model):
    """An uploaded product list that hasn't been saved to a shop yet. The visitor's
    session holds its id, so it's there after they sign up."""

    data = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)


class DiscountCode(models.Model):
    class Kind(models.TextChoices):
        PERCENT = "percent", "Percentage"
        AMOUNT = "amount", "Fixed amount"

    shop = models.ForeignKey(Shop, models.CASCADE, related_name="discounts")
    code = models.CharField(max_length=30)
    kind = models.CharField(max_length=7, choices=Kind)
    value = models.DecimalField(max_digits=8, decimal_places=2, validators=[MinValueValidator(CENT)])
    minimum_spend = models.DecimalField(
        max_digits=10, decimal_places=2, default=0, validators=[MinValueValidator(0)]
    )
    max_uses = models.PositiveIntegerField(null=True, blank=True)
    used = models.PositiveIntegerField(default=0, editable=False)
    expires_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-pk"]
        constraints = [
            models.UniqueConstraint(fields=["shop", "code"], name="unique_discount_code")
        ]

    def __str__(self):
        return self.code

    def problem(self, subtotal):
        """Why this code can't be used on a cart, or an empty string if it can."""
        if not self.is_active or (self.expires_at and self.expires_at <= timezone.now()):
            return _("This code has expired.")
        if self.max_uses is not None and self.used >= self.max_uses:
            return _("This code has been used up.")
        if subtotal < self.minimum_spend:
            return _("Spend at least %(amount)s to use this code.") % {
                "amount": money_text(self.minimum_spend, self.shop.currency)
            }
        return ""


class Cart(models.Model):
    """Belongs to a user, or to a guest whose session holds its id."""

    shop = models.ForeignKey(Shop, models.CASCADE, related_name="carts")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, models.CASCADE, null=True, blank=True, related_name="carts"
    )
    discount = models.ForeignKey(DiscountCode, models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["shop", "user"], name="one_cart_per_user")]


class CartItem(models.Model):
    cart = models.ForeignKey(Cart, models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, models.CASCADE)
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])

    class Meta:
        ordering = ["pk"]
        constraints = [
            models.UniqueConstraint(fields=["cart", "product"], name="unique_cart_product")
        ]


class WishlistItem(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.CASCADE, related_name="wishlist")
    product = models.ForeignKey(Product, models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "product"], name="unique_wishlist_product")
        ]


class Review(models.Model):
    product = models.ForeignKey(Product, models.CASCADE, related_name="reviews")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, models.CASCADE, related_name="reviews")
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    content = models.TextField(max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True)
    edited_at = models.DateTimeField(null=True, blank=True, editable=False)
    reply = models.TextField("the shop's reply", max_length=2000, blank=True)
    is_hidden = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at", "-pk"]
        constraints = [
            models.UniqueConstraint(fields=["product", "user"], name="one_review_per_user"),
            models.CheckConstraint(
                condition=Q(rating__gte=1, rating__lte=5), name="rating_between_1_and_5"
            ),
        ]


class StockAlert(models.Model):
    """Someone who wants an email when a product is back."""

    product = models.ForeignKey(Product, models.CASCADE, related_name="stock_alerts")
    email = models.EmailField()
    language = models.CharField(max_length=2, choices=settings.LANGUAGES, default="en")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["product", "email"], name="one_alert_per_email")
        ]


def new_access_key():
    return secrets.token_urlsafe(24)


def new_order_number():
    return f"SM-{timezone.now():%y%m%d}-{secrets.token_hex(4).upper()}"


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", gettext_lazy("Awaiting payment")
        PAID = "paid", gettext_lazy("Paid")
        CONFIRMED = "confirmed", gettext_lazy("Confirmed, pay on delivery")
        SHIPPED = "shipped", gettext_lazy("Shipped")
        DELIVERED = "delivered", gettext_lazy("Delivered")
        CANCELLED = "cancelled", gettext_lazy("Cancelled")

    class Payment(models.TextChoices):
        CARD = "card", gettext_lazy("Card")
        DELIVERY = "delivery", gettext_lazy("On delivery")
        # Only for orders that staff enter by hand.
        CASH = "cash", texts.CASH
        TERMINAL = "terminal", texts.CARD_TERMINAL
        LATER = "later", texts.PAY_LATER
        TRANSFER = "transfer", texts.BANK_TRANSFER

    shop = models.ForeignKey(Shop, models.PROTECT, related_name="orders")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, models.SET_NULL, null=True, blank=True, related_name="orders"
    )
    # The cart it came from, which is emptied once the order is placed.
    cart = models.ForeignKey(Cart, models.SET_NULL, null=True, editable=False)
    # Lets guests open their order from the emailed link.
    access_key = models.CharField(max_length=40, default=new_access_key, editable=False)
    payment_method = models.CharField(max_length=8, choices=Payment, default=Payment.CARD)
    number = models.CharField(max_length=30, unique=True, default=new_order_number, editable=False)
    status = models.CharField(max_length=12, choices=Status, default=Status.PENDING)
    currency = models.CharField(max_length=3)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    discount_code = models.ForeignKey(DiscountCode, models.SET_NULL, null=True, editable=False)
    discount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    shipping = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    tax = models.DecimalField(max_digits=12, decimal_places=2)
    tax_included = models.BooleanField(default=False)
    tax_lines = models.JSONField(default=list, editable=False)  # See pricing.Totals.
    small_business = models.BooleanField(default=False, editable=False)
    total = models.DecimalField(max_digits=12, decimal_places=2)

    email = models.EmailField()
    phone = models.CharField(max_length=40, blank=True)
    full_name = models.CharField(max_length=150)
    # The address stays empty when the customer collects the order.
    pickup = models.BooleanField(default=False)
    address = models.CharField(max_length=250, blank=True)
    city = models.CharField(max_length=100, blank=True)
    postal_code = models.CharField(max_length=20, blank=True)
    country = models.CharField(max_length=100, blank=True)
    language = models.CharField(max_length=2, choices=settings.LANGUAGES, default="en")

    note = models.CharField("note from the customer", max_length=500, blank=True)

    carrier = models.CharField(max_length=20, blank=True)
    tracking_number = models.CharField(max_length=100, blank=True)
    tracking_url = models.URLField(max_length=500, blank=True)

    stripe_account_id = models.CharField(max_length=255, blank=True, editable=False)
    stripe_session_id = models.CharField(max_length=255, blank=True, editable=False)
    stripe_payment_id = models.CharField(max_length=255, blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True, editable=False)
    shipped_at = models.DateTimeField(null=True, blank=True, editable=False)
    delivered_at = models.DateTimeField(null=True, blank=True, editable=False)
    # When all of it was paid back. aftersales.Refund has each payment, also partial ones.
    refunded_at = models.DateTimeField(null=True, blank=True, editable=False)

    class Meta:
        ordering = ["-created_at", "-pk"]

    def __str__(self):
        return self.number

    @property
    def status_label(self):
        if self.status == self.Status.CONFIRMED and self.payment_method == self.Payment.LATER:
            return str(texts.NOT_PAID_YET)
        at_pickup = {
            self.Status.CONFIRMED: _("Confirmed, pay at pickup"),
            self.Status.SHIPPED: _("Ready to collect"),
            self.Status.DELIVERED: _("Collected"),
        }
        return self.pickup and at_pickup.get(self.status) or self.get_status_display()

    @property
    def payment_label(self):
        if self.pickup and self.payment_method == self.Payment.DELIVERY:
            return _("At pickup")
        return self.get_payment_method_display()

    @property
    def carrier_name(self):
        return carrier_name(self.carrier)

    @property
    def tracking_link(self):
        return tracking_link(self.carrier, self.tracking_number, self.tracking_url)


class OrderItem(models.Model):
    """Copies the name and price, so later product edits don't rewrite history."""

    order = models.ForeignKey(Order, models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, models.SET_NULL, null=True)
    name = models.CharField(max_length=265)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField()
    tax_rate = models.DecimalField(max_digits=5, decimal_places=2, default=0)

    class Meta:
        ordering = ["pk"]

    @property
    def subtotal(self):
        return self.price * self.quantity
