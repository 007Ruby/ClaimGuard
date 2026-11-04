"""Settings for pytest. Tests always use the local database, never Supabase."""
import os

import dj_database_url

from config.settings import *  # noqa: F403

DATABASES = {
    "default": dj_database_url.parse(
        os.environ.get("TEST_DATABASE_URL", "postgres://postgres:postgres@localhost:5433/app")
    )
}
