import pytest
from django.core.exceptions import ImproperlyConfigured
from django.test import override_settings

from accounts.models import User
from config.env import validate_dev_sign_in

URL = "/api/auth/dev-sign-in/"
pytestmark = pytest.mark.django_db


def test_disabled_by_default(client):
    assert client.post(URL).status_code == 404
    assert not User.objects.exists()


@override_settings(DEBUG=False, DEV_SIGN_IN_ENABLED=True)
def test_refused_outside_debug_even_with_the_flag(client):
    assert client.post(URL).status_code == 404


@override_settings(DEBUG=True, DEV_SIGN_IN_ENABLED=False)
def test_refused_in_debug_without_the_flag(client):
    assert client.post(URL).status_code == 404


@override_settings(DEBUG=True, DEV_SIGN_IN_ENABLED=True)
def test_signs_in_when_enabled(client):
    assert client.post(URL).status_code == 204
    assert client.get("/api/auth/me/").json()["display_name"] == "Dev Admin"


@override_settings(DEBUG=True, DEV_SIGN_IN_ENABLED=True)
def test_personas_share_a_company(client):
    client.post(URL, {"persona": "admin"})
    client.post(URL, {"persona": "colleague"})
    assert User.objects.count() == 2
    assert User.objects.values("company").distinct().count() == 1


@override_settings(DEBUG=True, DEV_SIGN_IN_ENABLED=True)
def test_unknown_persona_is_refused(client):
    assert client.post(URL, {"persona": "other"}).status_code == 404


def test_app_refuses_to_start_with_flag_outside_debug():
    with pytest.raises(ImproperlyConfigured):
        validate_dev_sign_in(enabled=True, debug=False)
    validate_dev_sign_in(enabled=True, debug=True)
    validate_dev_sign_in(enabled=False, debug=False)
