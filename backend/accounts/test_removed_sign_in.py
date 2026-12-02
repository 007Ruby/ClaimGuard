from pathlib import Path

import pytest
from django.conf import settings

BACKEND = Path(__file__).resolve().parent.parent


@pytest.mark.parametrize("path", ["/api/auth/microsoft/login/", "/api/auth/microsoft/callback/", "/api/auth/dev-sign-in/"])
@pytest.mark.django_db
def test_old_sign_in_routes_are_gone(client, path):
    assert client.post(path).status_code == 404
    assert client.get(path).status_code == 404


def test_microsoft_settings_are_no_longer_required():
    assert not hasattr(settings, "MICROSOFT_CLIENT_SECRET")
    assert "MICROSOFT" not in (BACKEND / ".env.example").read_text()


def test_msal_is_no_longer_installed_by_the_project():
    assert "msal" not in (BACKEND / "requirements.txt").read_text()
