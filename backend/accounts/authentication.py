from rest_framework.authentication import SessionAuthentication


class SessionAuthentication401(SessionAuthentication):
    """Report signed-out requests as 401 so the frontend can tell them from a refusal."""

    def authenticate_header(self, request):
        return "Session"
