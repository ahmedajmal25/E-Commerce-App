from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.exceptions import ValidationError
from django.utils.http import urlsafe_base64_decode
from django.utils.translation import gettext as _
from rest_framework import serializers

from business.access import shops_for

from .models import User


class UserSerializer(serializers.ModelSerializer):
    has_shop = serializers.SerializerMethodField()
    email_confirmed = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "display_name", "has_shop", "email_confirmed"]
        read_only_fields = ["email"]

    def get_has_shop(self, user):
        """Their own, or one they work for."""
        return bool(shops_for(user))

    def get_email_confirmed(self, user):
        return bool(user.email_confirmed_at)


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(max_length=128, trim_whitespace=False)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError(_("You already have an account with this email. Sign in instead; it works in every shop."))
        return value

    def validate(self, data):
        user = User(**{k: v for k, v in data.items() if k != "password"})
        try:
            validate_password(data["password"], user)
        except ValidationError as error:
            raise serializers.ValidationError({"password": error.messages})
        return data

    def create(self, data):
        return User.objects.create_user(**data)


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()


class NewPasswordSerializer(serializers.Serializer):
    """Turns the uid and token from an emailed link back into its user."""

    uid = serializers.CharField(max_length=100)
    token = serializers.CharField(max_length=100)
    password = serializers.CharField(max_length=128, trim_whitespace=False)

    def validate(self, data):
        try:
            user = User.objects.get(pk=urlsafe_base64_decode(data["uid"]).decode(), is_active=True)
        except (User.DoesNotExist, ValueError, OverflowError):
            user = None
        if user is None or not default_token_generator.check_token(user, data["token"]):
            raise serializers.ValidationError(
                {"detail": _("This link has expired or was already used. Please request a new one.")}
            )
        try:
            validate_password(data["password"], user)
        except ValidationError as error:
            raise serializers.ValidationError({"password": error.messages})
        return {"user": user, "password": data["password"]}


CONFIRM_SALT = "confirm-email"
CONFIRM_DAYS = 7  # The email says so too.


def confirmation_token(user):
    return signing.dumps([user.pk, user.email], salt=CONFIRM_SALT)


class ConfirmEmailSerializer(serializers.Serializer):
    """Turns the token from an emailed link back into its user."""

    token = serializers.CharField(max_length=500)

    def validate(self, data):
        try:
            pk, email = signing.loads(
                data["token"], salt=CONFIRM_SALT, max_age=CONFIRM_DAYS * 24 * 60 * 60
            )
            # Not for an address the account no longer has.
            return {"user": User.objects.get(pk=pk, email=email, is_active=True)}
        except (signing.BadSignature, User.DoesNotExist):
            raise serializers.ValidationError(
                {"detail": _("This link has expired. Sign in and ask for a new one.")}
            )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(max_length=128, trim_whitespace=False)
