from django.conf import settings
from django.db import models
from django.utils.translation import gettext_lazy as _

from store.models import Shop


class Suspension(models.Model):
    """Exists for as long as a shop is suspended. See Shop.is_open."""

    class Ground(models.TextChoices):
        ILLEGAL = "illegal", _("Illegal content or products")
        TERMS = "terms", _("Against our terms")

    shop = models.OneToOneField(Shop, models.CASCADE, related_name="suspension")
    ground = models.CharField(max_length=10, choices=Ground)
    reason = models.TextField(max_length=2000)  # The owner reads this.
    created_at = models.DateTimeField(auto_now_add=True)


class LogError(Exception):
    pass


class LogQuerySet(models.QuerySet):
    def update(self, **values):
        raise LogError("The log can't be changed.")

    def delete(self):
        raise LogError("The log can't be changed.")


class LogEntry(models.Model):
    """What staff did, for good. The database refuses changes too (migration 0002).

    Names are copied rather than linked, so that deleting a shop or an account
    never has to touch the log.
    """

    class Action(models.TextChoices):
        TRIAL_SET = "trial_set"
        MADE_COMPLIMENTARY = "made_complimentary"
        SUSPENDED = "suspended"
        REOPENED = "reopened"
        HELP_ANSWERED = "help_answered"
        HELP_CLOSED = "help_closed"
        REPORT_DECIDED = "report_decided"

    created_at = models.DateTimeField(auto_now_add=True)
    staff_email = models.EmailField()
    shop_id = models.BigIntegerField(db_index=True)
    shop_name = models.CharField(max_length=60)
    action = models.CharField(max_length=20, choices=Action)
    details = models.JSONField(default=dict)

    objects = LogQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at", "-pk"]

    def save(self, *args, **kwargs):
        if self.pk:
            raise LogError("The log can't be changed.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise LogError("The log can't be changed.")


class HelpRequest(models.Model):
    """A question from a shop to the platform, and everything said about it."""

    class Status(models.TextChoices):
        WAITING = "waiting"  # For the platform's answer.
        ANSWERED = "answered"
        CLOSED = "closed"

    shop = models.ForeignKey(Shop, models.CASCADE, related_name="help_requests")
    subject = models.CharField(max_length=120)
    status = models.CharField(max_length=8, choices=Status, default=Status.WAITING)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-pk"]


class HelpMessage(models.Model):
    request = models.ForeignKey(HelpRequest, models.CASCADE, related_name="messages")
    from_staff = models.BooleanField()
    body = models.TextField(max_length=5000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["pk"]


class ShopReport(models.Model):
    """Someone says that a shop does something illegal or dishonest."""

    class Kind(models.TextChoices):
        ILLEGAL = "illegal"
        COUNTERFEIT = "counterfeit"
        SCAM = "scam"
        PRIVACY = "privacy"
        CHILD_SAFETY = "child_safety"  # The only kind that may be anonymous.
        OTHER = "other"

    shop = models.ForeignKey(Shop, models.CASCADE, related_name="reports")
    kind = models.CharField(max_length=12, choices=Kind)
    page = models.CharField(max_length=500, blank=True)
    explanation = models.TextField(max_length=5000)
    name = models.CharField(max_length=150, blank=True)
    email = models.EmailField(blank=True)
    language = models.CharField(max_length=2, choices=settings.LANGUAGES, default="en")
    created_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    decision = models.TextField(max_length=2000, blank=True)  # Sent to the person who reported it.

    class Meta:
        ordering = ["-created_at", "-pk"]


class JobRun(models.Model):
    """One run of `manage.py run_jobs`, so that a silent stop gets noticed."""

    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True)
    error = models.CharField(max_length=100, blank=True)  # The kind of error only.

    class Meta:
        ordering = ["-pk"]
