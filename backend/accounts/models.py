from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra):
        if not email:
            raise ValueError("An email address is required.")
        user = self.model(email=email.strip().lower(), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        extra = {"is_staff": True, "is_superuser": True, "email_confirmed_at": timezone.now(), **extra}
        return self.create_user(email, password, **extra)

    def get_by_natural_key(self, email):
        return self.get(email=email.strip().lower())


class User(AbstractUser):
    """Signs in with an email address instead of a username."""

    username = None
    email = models.EmailField(unique=True)
    # Empty until they have opened a link that was sent there.
    email_confirmed_at = models.DateTimeField(null=True, blank=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    def clean(self):
        super().clean()
        self.email = self.email.lower()

    def confirm_email(self):
        if not self.email_confirmed_at:
            self.email_confirmed_at = timezone.now()
            self.save(update_fields=["email_confirmed_at"])

    @property
    def display_name(self):
        return self.get_full_name() or self.email.split("@")[0]
