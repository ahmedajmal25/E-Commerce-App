import hashlib
import logging

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.views.decorators.csrf import ensure_csrf_cookie
from django.utils.decorators import method_decorator
from django.utils.translation import gettext as _
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle
from rest_framework.views import APIView

from store.cart import find_cart, merge_guest_cart
from store.emails import quietly, send_confirmation, send_password_reset
from store.shop import find_shop

from .models import User
from .serializers import (
    ConfirmEmailSerializer,
    LoginSerializer,
    NewPasswordSerializer,
    PasswordResetSerializer,
    RegisterSerializer,
    UserSerializer,
)


logger = logging.getLogger(__name__)


class AccountThrottle(SimpleRateThrottle):
    """Limits password guesses per account. The visitor's address can be faked
    unless a trusted proxy sets it, so a limit by address isn't enough."""

    scope = "account"

    def get_cache_key(self, request, view):
        email = request.data.get("email") if isinstance(request.data, dict) else None
        if not isinstance(email, str):
            return None
        digest = hashlib.sha256(email.strip().lower().encode()).hexdigest()
        return self.cache_format % {"scope": self.scope, "ident": digest}


class PasswordResetThrottle(AccountThrottle):
    """Stops someone flooding another person's inbox."""

    scope = "password_reset"


def sign_in(request, user):
    guest_cart = None if request.user.is_authenticated else find_cart(request)
    login(request, user)
    if guest_cart:
        merge_guest_cart(guest_cart, user)


@method_decorator(ensure_csrf_cookie, name="dispatch")
class MeView(APIView):
    """Who is signed in. Also hands the browser its CSRF cookie."""

    def get(self, request):
        user = request.user
        return Response({"user": UserSerializer(user).data if user.is_authenticated else None})


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"user": serializer.data})


class RegisterView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        sign_in(request, user)
        quietly(send_confirmation, find_shop(request), user)  # They can ask for it again.
        return Response({"user": UserSerializer(user).data}, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    throttle_classes = [ScopedRateThrottle, AccountThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(request, **serializer.validated_data)
        if user is None:
            return Response(
                {"detail": _("Wrong email or password.")}, status=status.HTTP_400_BAD_REQUEST
            )
        sign_in(request, user)
        return Response({"user": UserSerializer(user).data})


class PasswordResetView(APIView):
    """Answers the same way whether or not the account exists."""

    throttle_classes = [ScopedRateThrottle, PasswordResetThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = PasswordResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].lower()
        user = User.objects.filter(email=email, is_active=True).first()
        if user and user.has_usable_password():
            try:
                send_password_reset(find_shop(request), user)
            except OSError:  # Includes every SMTP error.
                logger.exception("Could not send a password reset email")
                return Response(
                    {"detail": _("We couldn't send the email. Please try again later.")},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        return Response(status=status.HTTP_204_NO_CONTENT)


class NewPasswordView(APIView):
    """Sets a new password. Django then signs the user out everywhere."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = NewPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.set_password(serializer.validated_data["password"])
        user.save(update_fields=["password"])
        user.confirm_email()  # The link was sent there.
        return Response(status=status.HTTP_204_NO_CONTENT)


class SendConfirmationView(APIView):
    """Sends the link again."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "confirm_email"

    def post(self, request):
        if request.user.email_confirmed_at:
            return Response({"sent": False})
        try:
            link = send_confirmation(find_shop(request), request.user)
        except OSError:  # Includes every SMTP error.
            logger.exception("Could not send a confirmation email")
            return Response(
                {"detail": _("We couldn't send the email. Please try again later.")},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        # In development the email is only printed, so the page offers the link.
        return Response({"sent": True, **({"demo_link": link} if settings.DEMO_EMAILS else {})})


class ConfirmEmailView(APIView):
    """Works in any browser, signed in or not."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth"

    def post(self, request):
        serializer = ConfirmEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.confirm_email()
        return Response({"email": user.email})


class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)
