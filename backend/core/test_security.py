from unittest.mock import patch

import pytest
from django.conf import settings
from django.core.cache import cache
from rest_framework.test import APIClient
from rest_framework.throttling import UserRateThrottle


@pytest.mark.django_db
def test_responses_carry_security_headers(client):
    response = client.get("/api/health/")
    assert response["X-Frame-Options"] == "DENY"
    assert response["X-Content-Type-Options"] == "nosniff"
    assert "default-src 'none'" in response["Content-Security-Policy"]


def test_session_expires_after_12_hours():
    assert settings.SESSION_COOKIE_AGE == 43200


def test_session_cookie_is_hidden_from_javascript():
    assert settings.SESSION_COOKIE_HTTPONLY is True


def test_api_only_renders_json():
    assert settings.REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"] == ["rest_framework.renderers.JSONRenderer"]


def test_signed_in_requests_are_rate_limited(user):
    cache.clear()
    api = APIClient()
    api.force_login(user)
    with patch.object(UserRateThrottle, "rate", "2/min", create=True):
        statuses = [api.get("/api/auth/me/").status_code for _ in range(3)]
    cache.clear()
    assert statuses == [200, 200, 429]
