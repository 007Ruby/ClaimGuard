from rest_framework.throttling import ScopedRateThrottle, SimpleRateThrottle


class AuthAddressThrottle(ScopedRateThrottle):
    """Limits sign-in and sign-up attempts from one network address."""

    scope_attr = "throttle_scope"


class LoginUsernameThrottle(SimpleRateThrottle):
    """Limits password guesses against one account, from any address."""

    scope = "login_username"

    def get_cache_key(self, request, view):
        username = str(request.data.get("username", "")).strip().lower()
        return self.cache_format % {"scope": self.scope, "ident": username} if username else None
