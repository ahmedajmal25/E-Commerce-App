from decimal import Decimal

from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework import serializers

from . import returns
from .dates import can_withdraw, withdrawal_ends_on
from .models import Document, Refund, ReturnRequest, Seller


class SellerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Seller
        fields = [
            "legal_name", "representative", "address", "postal_code", "city", "country", "email",
            "phone", "vat_id", "tax_number", "register_entry", "return_address",
            "pays_return_shipping",
        ]  # fmt: skip

    def validate_vat_id(self, value):
        return "".join(value.split()).upper()


class DocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = ["id", "number", "kind", "total", "issued_at"]


class RefundSerializer(serializers.ModelSerializer):
    class Meta:
        model = Refund
        fields = ["amount", "method", "reason", "created_at"]


class ReturnSerializer(serializers.ModelSerializer):
    items = serializers.SerializerMethodField()
    status_label = serializers.CharField(source="get_status_display")
    reason_label = serializers.CharField(source="get_reason_display")
    exemption_label = serializers.CharField(source="get_exemption_display")

    class Meta:
        model = ReturnRequest
        fields = [
            "id", "status", "status_label", "is_withdrawal", "reason", "reason_label", "comment",
            "name", "email", "message", "exemption", "exemption_label", "created_at",
            "received_at", "items",
        ]  # fmt: skip

    def get_items(self, request):
        return [
            {
                "id": item.pk,
                "order_item_id": item.order_item_id,
                "name": item.order_item.name,
                "quantity": item.quantity,
                "restocked": item.restocked,
            }
            for item in request.items.select_related("order_item")
        ]


class ManageReturnSerializer(ReturnSerializer):
    order_number = serializers.CharField(source="order.number")
    currency = serializers.CharField(source="order.currency")
    suggested_refund = serializers.SerializerMethodField()

    class Meta(ReturnSerializer.Meta):
        fields = [*ReturnSerializer.Meta.fields, "order_number", "currency", "suggested_refund"]

    def get_suggested_refund(self, request):
        return str(returns.refund_for(request)[1])


def order_summary(order):
    """What both the customer and the owner see about an order after the sale."""
    documents_ = order.documents.all()
    return {
        "documents": DocumentSerializer(documents_, many=True).data,
        "refunds": RefundSerializer(order.refunds.all(), many=True).data,
        "returnable": returns.returnable(order),
        "may_return": returns.may_request(order),
        "withdrawal": bool(returns.may_request(order) and can_withdraw(order, timezone.now())),
        "withdrawal_ends_on": withdrawal_ends_on(order),
        "reasons": [{"code": c.value, "label": str(c.label)} for c in ReturnRequest.Reason],
    }


class ReturnRequestInput(serializers.Serializer):
    items = serializers.ListField(child=serializers.DictField(), allow_empty=False)
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    reason = serializers.ChoiceField(choices=ReturnRequest.Reason.choices, required=False, allow_blank=True)
    comment = serializers.CharField(max_length=1000, required=False, allow_blank=True)

    def validate_items(self, items):
        try:
            wanted = {int(item["id"]): int(item["quantity"]) for item in items}
        except (KeyError, TypeError, ValueError):
            raise serializers.ValidationError(_("Choose how many of each item you want to return."))
        return {pk: n for pk, n in wanted.items() if n}


class AnswerInput(serializers.Serializer):
    message = serializers.CharField(max_length=1000, required=False, allow_blank=True)
    exemption = serializers.ChoiceField(
        choices=ReturnRequest.Exemption.choices, required=False, allow_blank=True
    )


class ReceiveInput(serializers.Serializer):
    restock = serializers.DictField(child=serializers.IntegerField(min_value=0), required=False)

    def validate_restock(self, value):
        try:
            return {int(pk): n for pk, n in value.items()}
        except ValueError:
            raise serializers.ValidationError(_("Choose how many of each item you want to return."))


class RefundInput(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    already_refunded = serializers.DecimalField(max_digits=12, decimal_places=2)
    paid_back = serializers.BooleanField(required=False, default=False)
    reason = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")


class LegalTextInput(serializers.Serializer):
    language = serializers.ChoiceField(choices=["en", "de", "fr", "es"])
    text = serializers.CharField(max_length=50_000)
