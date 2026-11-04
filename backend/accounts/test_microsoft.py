from unittest.mock import patch

import pytest

from accounts.microsoft import FLOW_SESSION_KEY
from accounts.models import User
from accounts.provisioning import PERSONAL_ACCOUNT_TENANT

CLAIMS = {"oid": "oid-1", "tid": "tenant-1", "preferred_username": "ruby@gulf.test", "name": "Ruby"}


@pytest.fixture
def msal_client():
    with patch("accounts.microsoft.msal.ConfidentialClientApplication") as factory:
        client = factory.return_value
        client.initiate_auth_code_flow.return_value = {"auth_uri": "https://login.test/authorize", "state": "s"}
        yield client


def start(client):
    return client.get("/api/auth/microsoft/login/")


@pytest.mark.django_db
def test_login_redirects_to_microsoft_with_the_configured_callback(client, msal_client):
    response = start(client)
    assert response.status_code == 302
    assert response["Location"] == "https://login.test/authorize"
    assert msal_client.initiate_auth_code_flow.call_args.kwargs["redirect_uri"] == (
        "http://frontend.test/api/auth/microsoft/callback/"
    )
    assert FLOW_SESSION_KEY in client.session


@pytest.mark.django_db
def test_callback_signs_user_in(client, msal_client):
    msal_client.acquire_token_by_auth_code_flow.return_value = {"id_token_claims": CLAIMS}
    start(client)
    response = client.get("/api/auth/microsoft/callback/", {"code": "c", "state": "s"})
    assert response["Location"] == "http://frontend.test/"
    assert client.session["_auth_user_id"] == str(User.objects.get().pk)


@pytest.mark.django_db
def test_callback_without_a_started_sign_in_fails(client, msal_client):
    response = client.get("/api/auth/microsoft/callback/", {"code": "c", "state": "s"})
    assert response["Location"] == "http://frontend.test/sign-in?error=sign_in_failed"


@pytest.mark.django_db
def test_callback_rejects_mismatched_state(client, msal_client):
    msal_client.acquire_token_by_auth_code_flow.side_effect = ValueError("state mismatch")
    start(client)
    response = client.get("/api/auth/microsoft/callback/", {"code": "c", "state": "wrong"})
    assert response["Location"].endswith("error=sign_in_failed")
    assert "_auth_user_id" not in client.session


@pytest.mark.django_db
def test_callback_reports_a_microsoft_error(client, msal_client):
    msal_client.acquire_token_by_auth_code_flow.return_value = {"error": "invalid_grant"}
    start(client)
    response = client.get("/api/auth/microsoft/callback/", {"code": "c", "state": "s"})
    assert response["Location"].endswith("error=sign_in_failed")


@pytest.mark.django_db
def test_callback_rejects_personal_accounts(client, msal_client):
    msal_client.acquire_token_by_auth_code_flow.return_value = {
        "id_token_claims": {**CLAIMS, "tid": PERSONAL_ACCOUNT_TENANT}
    }
    start(client)
    response = client.get("/api/auth/microsoft/callback/", {"code": "c", "state": "s"})
    assert response["Location"].endswith("error=personal_account")
    assert not User.objects.exists()
