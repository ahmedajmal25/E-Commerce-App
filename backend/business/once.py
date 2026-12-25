"""Forms that must not count twice carry a `request_id` the browser made up."""

from rest_framework import serializers

from .models import Submission


class RequestIdSerializer(serializers.Serializer):
    request_id = serializers.UUIDField()


def once(shop, kind, request_id):
    """(submission, is_first). Call inside the transaction that does the work: a second
    click waits for the first, and may try again if the first one failed."""
    return Submission.objects.get_or_create(shop=shop, key=f"{kind}:{request_id}")
