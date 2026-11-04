from unittest.mock import patch

import pytest
from django.db import DatabaseError


@pytest.mark.django_db
def test_health_is_ok_when_database_responds(client):
    response = client.get("/api/health/")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_health_is_unavailable_when_database_fails(client):
    with patch("core.views.connection.cursor", side_effect=DatabaseError):
        response = client.get("/api/health/")
    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}
