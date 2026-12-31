from datetime import timedelta

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

# A request ends well before this (ai.LONGEST_WAIT), unless the server stopped.
STUCK_AFTER = timedelta(minutes=2)


class DescriptionDraft(models.Model):
    """A description written by AI. Only approving it changes the product."""

    class Status(models.TextChoices):
        WRITING = "writing"
        READY = "ready"
        NOT_ENOUGH = "not_enough_information"
        FAILED = "failed"
        APPROVED = "approved"
        REJECTED = "rejected"
        REPLACED = "replaced"  # By a newer draft.

    class Error(models.TextChoices):
        BUSY = "busy"  # The AI service asked us to wait.
        UNAVAILABLE = "unavailable"
        SET_UP = "set_up"  # A wrong key or model name: trying again won't help.
        BAD_ANSWER = "bad_answer"
        LIMIT = "limit"
        STOPPED = "stopped"

    shop = models.ForeignKey("store.Shop", models.CASCADE, related_name="description_drafts")
    product = models.ForeignKey("store.Product", models.CASCADE, related_name="description_drafts")
    language = models.CharField(max_length=2, choices=settings.LANGUAGES)
    text = models.TextField(blank=True)  # The AI's own words. Never changed afterwards.
    edited_text = models.TextField(blank=True)  # Empty unless someone changed them.
    status = models.CharField(max_length=25, choices=Status, default=Status.WRITING)
    error = models.CharField(max_length=12, choices=Error, blank=True)
    provider = models.CharField(max_length=100)
    model = models.CharField(max_length=100)
    prompt_version = models.CharField(max_length=40)
    requests = models.PositiveSmallIntegerField(default=0)  # Including retries.
    input_tokens = models.PositiveIntegerField(default=0)
    output_tokens = models.PositiveIntegerField(default=0)
    duration_ms = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now)
    decided_at = models.DateTimeField(null=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        constraints = [
            # The AI service allows few requests a minute, so one product at a time.
            models.UniqueConstraint(
                fields=["shop"], condition=Q(status="writing"), name="one_draft_written_at_a_time"
            ),
            models.UniqueConstraint(
                fields=["product"], condition=Q(status="ready"), name="one_draft_to_decide_on"
            ),
        ]

    @property
    def final_text(self):
        return self.edited_text or self.text

    @classmethod
    def give_up_stuck(cls, shop):
        """The server stopped while these were being written, so they can be tried again."""
        cls.objects.filter(
            shop=shop, status=cls.Status.WRITING, created_at__lte=timezone.now() - STUCK_AFTER
        ).update(status=cls.Status.FAILED, error=cls.Error.STOPPED)


class DailyUse(models.Model):
    """Drafts one shop asked for in a day or, without a shop, all requests to the AI."""

    shop = models.ForeignKey("store.Shop", models.CASCADE, null=True, related_name="+")
    day = models.DateField()  # In UTC.
    used = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["shop", "day"], name="one_count_per_shop_and_day"),
            models.UniqueConstraint(
                fields=["day"], condition=Q(shop=None), name="one_count_per_day"
            ),
        ]
