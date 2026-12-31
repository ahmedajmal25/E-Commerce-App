from django.utils.translation import gettext_lazy as _
from rest_framework import serializers

from .models import DescriptionDraft

Error = DescriptionDraft.Error
MESSAGES = {
    Error.BUSY: _("The AI service is busy. Try again in a minute."),
    Error.UNAVAILABLE: _("The AI service didn't answer. Try again in a moment."),
    Error.SET_UP: _("AI descriptions aren't set up correctly. Please tell our support."),
    Error.BAD_ANSWER: _("The AI's text didn't pass our checks. Try again, or write it yourself."),
    Error.LIMIT: _("ShopMind has reached its limit for AI descriptions today. Try again tomorrow."),
    Error.STOPPED: _("Writing was interrupted. Try again."),
}
NOT_ENOUGH = _("There is too little information about this product. Give it a clearer name or category.")


class DraftSerializer(serializers.ModelSerializer):
    """Without the provider's details, which only matter to whoever runs ShopMind."""

    product_name = serializers.CharField(source="product.__str__", read_only=True)
    text = serializers.CharField(source="final_text", read_only=True)
    is_edited = serializers.SerializerMethodField()
    current_description = serializers.CharField(source="product.description", read_only=True)
    message = serializers.SerializerMethodField()

    class Meta:
        model = DescriptionDraft
        fields = [
            "id", "product", "product_name", "language", "status", "error", "message", "text",
            "is_edited", "current_description", "created_at", "decided_at",
        ]  # fmt: skip

    def get_is_edited(self, draft):
        return bool(draft.edited_text)

    def get_message(self, draft):
        if draft.status == DescriptionDraft.Status.NOT_ENOUGH:
            return NOT_ENOUGH
        return MESSAGES.get(draft.error, "")


class WriteSerializer(serializers.Serializer):
    product = serializers.IntegerField()


class EditSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=5000)


class ApproveSerializer(serializers.Serializer):
    replacing = serializers.CharField(required=False, allow_blank=True, default="", trim_whitespace=False)
