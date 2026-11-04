"""Microsoft sign-in using the authorization code flow with PKCE, handled by MSAL."""
import msal
from django.conf import settings

FLOW_SESSION_KEY = "microsoft_auth_flow"


class SignInError(Exception):
    pass


def _client():
    return msal.ConfidentialClientApplication(
        settings.MICROSOFT_CLIENT_ID,
        client_credential=settings.MICROSOFT_CLIENT_SECRET,
        # "organizations" accepts work accounts from any company.
        authority="https://login.microsoftonline.com/organizations",
    )


def start_sign_in(request):
    flow = _client().initiate_auth_code_flow(scopes=[], redirect_uri=settings.MICROSOFT_REDIRECT_URI)
    request.session[FLOW_SESSION_KEY] = flow
    return flow["auth_uri"]


def finish_sign_in(request):
    """Return the signed-in user's claims. MSAL checks the state and nonce values."""
    flow = request.session.pop(FLOW_SESSION_KEY, None)
    if flow is None:
        raise SignInError("No sign-in is in progress.")
    try:
        result = _client().acquire_token_by_auth_code_flow(flow, request.GET.dict())
    except ValueError as error:  # Raised when the returned state does not match.
        raise SignInError(str(error)) from error
    if "id_token_claims" not in result:
        raise SignInError(result.get("error", "unknown_error"))
    return result["id_token_claims"]
