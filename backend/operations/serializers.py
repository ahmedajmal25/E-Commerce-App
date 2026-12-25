from django.utils.translation import gettext as _
from rest_framework import serializers

from store.models import Shop

from .models import HelpMessage, HelpRequest, LogEntry, ShopReport, Suspension

# --- Input ------------------------------------------------------------------


class QuestionSerializer(serializers.Serializer):
    subject = serializers.CharField(max_length=120)
    body = serializers.CharField(max_length=5000)


class MessageSerializer(serializers.Serializer):
    body = serializers.CharField(max_length=5000)


class TrialSerializer(serializers.Serializer):
    last_day = serializers.DateField()


class SuspendSerializer(serializers.Serializer):
    ground = serializers.ChoiceField(Suspension.Ground)
    reason = serializers.CharField(max_length=2000)


class DecisionSerializer(serializers.Serializer):
    decision = serializers.CharField(max_length=2000)


class ReportSerializer(serializers.Serializer):
    shop = serializers.SlugRelatedField(slug_field="slug", queryset=Shop.objects.all())
    kind = serializers.ChoiceField(ShopReport.Kind)
    page = serializers.CharField(max_length=500, required=False, allow_blank=True)
    explanation = serializers.CharField(max_length=5000)
    name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    in_good_faith = serializers.BooleanField()

    def validate_in_good_faith(self, value):
        if not value:
            raise serializers.ValidationError(_("Please confirm this to send your report."))
        return value

    def validate(self, data):
        data.pop("in_good_faith")
        if data["kind"] != ShopReport.Kind.CHILD_SAFETY:
            missing = [name for name in ("name", "email") if not data.get(name)]
            if missing:
                raise serializers.ValidationError(
                    {name: _("We need this to look into your report.") for name in missing}
                )
        return data


# --- Output -----------------------------------------------------------------


class SuspensionSerializer(serializers.ModelSerializer):
    ground_label = serializers.CharField(source="get_ground_display")

    class Meta:
        model = Suspension
        fields = ["ground", "ground_label", "reason", "created_at"]


class HelpRequestSerializer(serializers.ModelSerializer):
    shop = serializers.SerializerMethodField()

    class Meta:
        model = HelpRequest
        fields = ["id", "shop", "subject", "status", "created_at", "updated_at"]

    def get_shop(self, question):
        return {"id": question.shop_id, "name": question.shop.name}


class HelpMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = HelpMessage
        fields = ["id", "from_staff", "body", "created_at"]


class HelpDetailSerializer(HelpRequestSerializer):
    messages = HelpMessageSerializer(many=True)

    class Meta(HelpRequestSerializer.Meta):
        fields = [*HelpRequestSerializer.Meta.fields, "messages"]


class ReportOutputSerializer(serializers.ModelSerializer):
    shop = serializers.SerializerMethodField()

    class Meta:
        model = ShopReport
        fields = [
            "id", "shop", "kind", "page", "explanation", "name", "email", "created_at",
            "decided_at", "decision",
        ]  # fmt: skip

    def get_shop(self, report):
        return {"id": report.shop_id, "name": report.shop.name}


class LogSerializer(serializers.ModelSerializer):
    class Meta:
        model = LogEntry
        fields = ["id", "created_at", "staff_email", "shop_id", "shop_name", "action", "details"]


class ShopRowSerializer(serializers.ModelSerializer):
    owner_email = serializers.CharField(source="owner.email", default="")
    is_suspended = serializers.SerializerMethodField()

    class Meta:
        model = Shop
        fields = [
            "id", "name", "slug", "url", "owner_email", "is_published", "is_suspended", "plan",
            "plan_is_current", "trial_ends_at", "created_at",
        ]  # fmt: skip

    def get_is_suspended(self, shop):
        return hasattr(shop, "suspension")
