from django.utils.translation import gettext as _
from rest_framework import serializers

from store.models import Order
from store.shipping import CARRIERS, OTHER

from .models import STAFF_ROLES, OfflineSale, StockChange, StockSettings

MANUAL_REASONS = [StockChange.Reason.DELIVERY, StockChange.Reason.CORRECTION, StockChange.Reason.COUNT]


class InviteSerializer(serializers.Serializer):
    email = serializers.EmailField()
    role = serializers.ChoiceField(choices=STAFF_ROLES)

    def validate_email(self, value):
        return value.strip().lower()


class RoleSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=STAFF_ROLES)


class NoteSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=2000)
    request_id = serializers.UUIDField()


class CustomerNoteSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=5000, allow_blank=True)


class ShipManySerializer(serializers.Serializer):
    numbers = serializers.ListField(child=serializers.CharField(max_length=30), min_length=1, max_length=200)
    carrier = serializers.ChoiceField(choices=["", OTHER, *CARRIERS], default="")


class StockLineSerializer(serializers.Serializer):
    product = serializers.IntegerField()
    change = serializers.IntegerField(required=False, min_value=-1_000_000, max_value=1_000_000)
    stock = serializers.IntegerField(required=False, min_value=0, max_value=1_000_000)


class StockEntrySerializer(serializers.Serializer):
    """A stocktaking gives what was counted. Everything else gives the difference."""

    request_id = serializers.UUIDField()
    reason = serializers.ChoiceField(choices=MANUAL_REASONS)
    note = serializers.CharField(max_length=200, allow_blank=True, default="")
    items = StockLineSerializer(many=True, allow_empty=False, max_length=5000)

    def validate(self, data):
        counting = data["reason"] == StockChange.Reason.COUNT
        name = "stock" if counting else "change"
        if any(name not in line for line in data["items"]):
            raise serializers.ValidationError({"items": _("Enter a number for every product.")})
        if data["reason"] == StockChange.Reason.DELIVERY and any(i["change"] < 1 for i in data["items"]):
            raise serializers.ValidationError({"items": _("A delivery only adds stock.")})
        if len({line["product"] for line in data["items"]}) != len(data["items"]):
            raise serializers.ValidationError({"items": _("A product is listed twice.")})
        return data


class StockSettingsSerializer(serializers.ModelSerializer):
    low_stock_level = serializers.IntegerField(min_value=0, max_value=10000, required=False)

    class Meta:
        model = StockSettings
        fields = ["low_stock_level", "low_stock_email"]


class OrderLineSerializer(serializers.Serializer):
    product = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=1000)


class OfflineOrderSerializer(serializers.Serializer):
    """Only the products and the way of paying are needed for someone in the shop."""

    request_id = serializers.UUIDField(required=False)
    items = OrderLineSerializer(many=True, allow_empty=False, max_length=200)
    place = serializers.ChoiceField(choices=OfflineSale.Place.choices, default="shop")
    payment_method = serializers.ChoiceField(choices=["cash", "terminal", "transfer", "later"])
    handed_over = serializers.BooleanField(default=True)
    pickup = serializers.BooleanField(default=False)
    email = serializers.EmailField(allow_blank=True, default="")
    full_name = serializers.CharField(max_length=150, allow_blank=True, default="")
    phone = serializers.CharField(max_length=40, allow_blank=True, default="")
    address = serializers.CharField(max_length=250, allow_blank=True, default="")
    city = serializers.CharField(max_length=100, allow_blank=True, default="")
    postal_code = serializers.CharField(max_length=20, allow_blank=True, default="")
    country = serializers.CharField(max_length=2, allow_blank=True, default="")
    note = serializers.CharField(max_length=500, allow_blank=True, default="")
    discount_code = serializers.CharField(max_length=30, allow_blank=True, default="")
    expected_total = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)

    def validate(self, data):
        shop = self.context["shop"]
        ids = [line["product"] for line in data["items"]]
        if shop.products.filter(pk__in=ids).count() != len(set(ids)):
            raise serializers.ValidationError({"items": _("Choose products from your own list.")})
        quantities = {}
        for line in data["items"]:
            quantities[line["product"]] = quantities.get(line["product"], 0) + line["quantity"]
        data["items"] = [{"product_id": pk, "quantity": n} for pk, n in quantities.items()]
        data["email"] = data["email"].lower()
        data["pickup"] = data["pickup"] or data["handed_over"]
        if data["payment_method"] == Order.Payment.LATER and not data["full_name"]:
            raise serializers.ValidationError({"full_name": _("Say who has to pay later.")})
        if data["pickup"]:
            data.update(address="", city="", postal_code="", country="")
        else:
            missing = {
                name: _("This field is required.")
                for name in ["full_name", "address", "city", "postal_code", "country"]
                if not data[name]
            }
            if missing:
                raise serializers.ValidationError(missing)
            if data["country"] not in shop.ships_to:
                raise serializers.ValidationError({"country": _("This shop doesn't deliver to this country.")})
        names = ["email", "phone", "full_name", "pickup", "address", "city", "postal_code", "country", "note"]
        data["details"] = {name: data[name] for name in names}
        return data


class PaymentReceivedSerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=["cash", "terminal", "transfer"])
