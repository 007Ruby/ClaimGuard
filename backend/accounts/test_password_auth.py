from unittest.mock import patch

import pytest
from django.core.cache import cache
from django.test import Client
from rest_framework.throttling import SimpleRateThrottle

from accounts.models import User

pytestmark = pytest.mark.django_db
PASSWORD = "harbour-crane-delay"


def sign_up(client, username="ruby", password=PASSWORD, **extra):
    return client.post("/api/auth/signup/", {"username": username, "password": password, **extra}, content_type="application/json")


def sign_in(client, username="ruby", password=PASSWORD):
    return client.post("/api/auth/login/", {"username": username, "password": password}, content_type="application/json")


def test_sign_up_creates_an_administrator_in_a_new_company(client):
    response = sign_up(client, company_name="BuildCo")
    assert response.status_code == 201
    user = User.objects.get()
    assert (user.username, user.role, user.company.name) == ("ruby", "admin", "BuildCo")
    assert client.get("/api/auth/me/").json()["username"] == "ruby"


def test_sign_up_names_the_company_when_none_is_given(client):
    sign_up(client)
    assert User.objects.get().company.name == "ruby's company"


def test_sign_up_rejects_a_taken_username_in_any_case(client):
    sign_up(client)
    assert sign_up(Client(), username="RUBY").status_code == 400


@pytest.mark.parametrize("password", ["short1", "password123", "1234567890123", "qwertyuiop"])
def test_sign_up_rejects_weak_passwords(client, password):
    assert sign_up(client, password=password).status_code == 400
    assert not User.objects.exists()


@pytest.mark.parametrize("username", ["ab", "has space", "x" * 31, "semi;colon"])
def test_sign_up_rejects_invalid_usernames(client, username):
    assert sign_up(client, username=username).status_code == 400


def test_sign_in_ignores_username_case(client):
    sign_up(client)
    other = Client()
    assert sign_in(other, username="Ruby").status_code == 200


def test_wrong_password_and_unknown_user_get_the_same_answer(client):
    sign_up(client)
    wrong = sign_in(Client(), password="not-the-password")
    unknown = sign_in(Client(), username="nobody")
    assert wrong.status_code == unknown.status_code == 400
    assert wrong.json() == unknown.json() == {"detail": "Username or password is incorrect."}


def test_disabled_user_cannot_sign_in(client):
    sign_up(client)
    User.objects.update(is_active=False)
    assert sign_in(Client()).status_code == 400


def test_sign_in_issues_a_new_session_id(client):
    sign_up(client)
    other = Client()
    other.get("/api/auth/csrf/")
    other.cookies["sessionid"] = "planted-by-attacker"
    sign_in(other)
    assert other.cookies["sessionid"].value != "planted-by-attacker"


def test_sign_in_requires_a_csrf_token():
    client = Client(enforce_csrf_checks=True)
    assert sign_in(client).status_code == 403
    client.get("/api/auth/csrf/")
    response = client.post(
        "/api/auth/login/",
        {"username": "ruby", "password": PASSWORD},
        content_type="application/json",
        HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value,
    )
    assert response.status_code == 400  # Past the CSRF check, then refused as unknown.


def test_csrf_endpoint_sets_the_cookie(client):
    assert "csrftoken" in client.get("/api/auth/csrf/").cookies


def test_repeated_guesses_against_one_username_are_limited(client):
    cache.clear()
    with patch.object(SimpleRateThrottle, "THROTTLE_RATES", {"auth": "100/min", "login_username": "3/min"}):
        statuses = [sign_in(Client(), password=f"guess-{n}").status_code for n in range(4)]
    cache.clear()
    assert statuses == [400, 400, 400, 429]


def test_password_is_never_returned(client):
    assert "password" not in sign_up(client).json()
