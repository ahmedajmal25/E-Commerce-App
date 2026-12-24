from rest_framework import authentication


class SessionAuthentication(authentication.SessionAuthentication):
    """DRF only checks CSRF for signed-in users. Guests also have a session here
    (their cart), and sign-in itself needs protecting, so check everyone."""

    def authenticate(self, request):
        self.enforce_csrf(request)
        user = getattr(request._request, "user", None)
        if not user or not user.is_active:
            return None
        return (user, None)
