import secrets
from decimal import ROUND_HALF_UP, Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import F, Q
from django.utils import timezone
from django.utils.text import slugify

CENT = Decimal("0.01")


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
        raise ValidationError("Use a full https:// address, or a path starting with /.")


class Shop(models.Model):
    class Currency(models.TextChoices):
        USD = "USD", "US dollar"
        EUR = "EUR", "Euro"
        GBP = "GBP", "British pound"

    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True)
    tagline = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    logo = models.ImageField(upload_to="logos/", blank=True)
    currency = models.CharField(max_length=3, choices=Currency, default=Currency.USD)
    tax_rate = models.DecimalField(
        "tax rate (%)",
        max_digits=5,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        help_text="Added to the subtotal at checkout.",
    )

    def __str__(self):
        return self.name

    def totals(self, subtotal):
        subtotal = Decimal(subtotal).quantize(CENT)
        tax = (subtotal * self.tax_rate / 100).quantize(CENT, ROUND_HALF_UP)
        return {"subtotal": subtotal, "tax": tax, "total": subtotal + tax}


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
    stock = models.PositiveIntegerField(default=0)
    image = models.ImageField(upload_to="products/", blank=True)
    image_url = models.CharField(
        max_length=500,
        blank=True,
        validators=[validate_image_url],
        help_text="Used when no image is uploaded.",
    )
    is_active = models.BooleanField("visible in store", default=True)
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
        return self.name

    def clean(self):
        if self.category_id and self.shop_id and self.category.shop_id != self.shop_id:
            raise ValidationError({"category": "This category belongs to another shop."})

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(Product.objects.filter(shop=self.shop), self.name)
        super().save(*args, **kwargs)

    @property
    def picture(self):
        return self.image.url if self.image else self.image_url


class Cart(models.Model):
    """Belongs to a user, or to a guest whose session holds its id."""

    shop = models.ForeignKey(Shop, models.CASCADE, related_name="carts")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, models.CASCADE, null=True, blank=True, related_name="carts"
    )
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

    class Meta:
        ordering = ["-created_at", "-pk"]
        constraints = [
            models.UniqueConstraint(fields=["product", "user"], name="one_review_per_user"),
            models.CheckConstraint(
                condition=Q(rating__gte=1, rating__lte=5), name="rating_between_1_and_5"
            ),
        ]


def new_order_number():
    return f"SM-{timezone.now():%y%m%d}-{secrets.token_hex(4).upper()}"


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Awaiting payment"
        PAID = "paid", "Paid"
        SHIPPED = "shipped", "Shipped"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    shop = models.ForeignKey(Shop, models.PROTECT, related_name="orders")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, models.SET_NULL, null=True, related_name="orders"
    )
    number = models.CharField(max_length=30, unique=True, default=new_order_number, editable=False)
    status = models.CharField(max_length=12, choices=Status, default=Status.PENDING)
    currency = models.CharField(max_length=3)
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    tax = models.DecimalField(max_digits=12, decimal_places=2)
    total = models.DecimalField(max_digits=12, decimal_places=2)

    email = models.EmailField()
    full_name = models.CharField(max_length=150)
    address = models.CharField(max_length=250)
    city = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=20)
    country = models.CharField(max_length=100)

    stripe_session_id = models.CharField(max_length=255, blank=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True, editable=False)

    class Meta:
        ordering = ["-created_at", "-pk"]

    def __str__(self):
        return self.number


class OrderItem(models.Model):
    """Copies the name and price, so later product edits don't rewrite history."""

    order = models.ForeignKey(Order, models.CASCADE, related_name="items")
    product = models.ForeignKey(Product, models.SET_NULL, null=True)
    name = models.CharField(max_length=200)
    price = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField()

    class Meta:
        ordering = ["pk"]

    @property
    def subtotal(self):
        return self.price * self.quantity


def return_stock(items):
    for item in items:
        if item.product_id:
            Product.objects.filter(pk=item.product_id).update(stock=F("stock") + item.quantity)
