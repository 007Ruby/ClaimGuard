"""Settings for pytest. Tests always use the local database, never Supabase."""
import os

import dj_database_url

from config.settings import *  # noqa: F403

DATABASES = {
    "default": dj_database_url.parse(
        os.environ.get("TEST_DATABASE_URL", "postgres://postgres:postgres@localhost:5433/app")
    )
}

FRONTEND_URL = "http://frontend.test"
MICROSOFT_CLIENT_ID = "test-client"
MICROSOFT_CLIENT_SECRET = "test-secret"
MICROSOFT_REDIRECT_URI = "http://frontend.test/api/auth/microsoft/callback/"

# Tests make many requests quickly. test_security.py checks throttling directly.
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = {"user": "100000/min"}  # noqa: F405
