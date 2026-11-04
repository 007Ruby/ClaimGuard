import logging
from urllib.parse import urlencode

from django.conf import settings
from django.contrib.auth import login
from django.shortcuts import redirect
from django.views import View

from accounts.microsoft import SignInError, finish_sign_in, start_sign_in
from accounts.provisioning import DisabledAccountError, PersonalAccountError, provision_user

logger = logging.getLogger(__name__)


def _frontend(path, **query):
    suffix = f"?{urlencode(query)}" if query else ""
    return redirect(f"{settings.FRONTEND_URL}{path}{suffix}")


class MicrosoftLoginView(View):
    def get(self, request):
        return redirect(start_sign_in(request))


class MicrosoftCallbackView(View):
    def get(self, request):
        try:
            user = provision_user(finish_sign_in(request))
        except PersonalAccountError:
            return _frontend("/sign-in", error="personal_account")
        except DisabledAccountError:
            return _frontend("/sign-in", error="account_disabled")
        except SignInError as error:
            logger.warning("Microsoft sign-in failed: %s", error)
            return _frontend("/sign-in", error="sign_in_failed")
        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        return _frontend("/")
