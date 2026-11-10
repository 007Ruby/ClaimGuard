"""Sign in as a fake user during local development. Disabled everywhere else."""
from django.conf import settings
from django.contrib.auth import login
from django.http import Http404
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.provisioning import provision_user

# Two users in one company, so project access rules can be tried by hand.
PERSONAS = {
    "admin": {"oid": "dev-admin", "preferred_username": "dev.admin@dev.test", "name": "Dev Admin"},
    "colleague": {"oid": "dev-colleague", "preferred_username": "dev.colleague@dev.test", "name": "Dev Colleague"},
}


class DevSignInView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        if not (settings.DEBUG and settings.DEV_SIGN_IN_ENABLED):
            raise Http404
        persona = PERSONAS.get(request.data.get("persona", "admin"))
        if persona is None:
            raise Http404
        user = provision_user({**persona, "tid": "dev-tenant"})
        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        return Response(status=204)
