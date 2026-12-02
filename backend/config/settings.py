from pathlib import Path

import dj_database_url
from dotenv import load_dotenv

from config.env import csv_list, flag, required

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

SECRET_KEY = required("DJANGO_SECRET_KEY")
DEBUG = flag("DJANGO_DEBUG")
ALLOWED_HOSTS = csv_list("DJANGO_ALLOWED_HOSTS")

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "rest_framework",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {
    "default": dj_database_url.parse(
        required("DATABASE_URL"), conn_max_age=60, conn_health_checks=True
    )
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
LANGUAGE_CODE = "en-au"
TIME_ZONE = "UTC"
USE_TZ = True

REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "UNAUTHENTICATED_USER": None,
}

INSTALLED_APPS += ["core"]

INSTALLED_APPS += ["django.contrib.auth", "django.contrib.sessions", "accounts"]
AUTH_USER_MODEL = "accounts.User"

MIDDLEWARE += [
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
]

FRONTEND_URL = required("FRONTEND_URL")
MICROSOFT_CLIENT_ID = required("MICROSOFT_CLIENT_ID")
MICROSOFT_CLIENT_SECRET = required("MICROSOFT_CLIENT_SECRET")
MICROSOFT_REDIRECT_URI = f"{FRONTEND_URL}/api/auth/microsoft/callback/"

CSRF_TRUSTED_ORIGINS = [FRONTEND_URL]
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

REST_FRAMEWORK.pop("UNAUTHENTICATED_USER")
REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"] = ["accounts.authentication.SessionAuthentication401"]

INSTALLED_APPS += ["projects"]

INSTALLED_APPS += ["audit"]

INSTALLED_APPS += ["records"]

INSTALLED_APPS += ["django.contrib.postgres", "contracts"]

INSTALLED_APPS += ["assistant"]

# Security settings. See the Threadline Security Design document.
from django.utils.csp import CSP  # noqa: E402

MIDDLEWARE += [
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "django.middleware.csp.ContentSecurityPolicyMiddleware",
]
X_FRAME_OPTIONS = "DENY"
# The API only returns JSON, so its responses never need to load anything.
SECURE_CSP = {"default-src": [CSP.NONE], "frame-ancestors": [CSP.NONE]}
SESSION_COOKIE_AGE = 12 * 60 * 60  # 12 hours
REST_FRAMEWORK["DEFAULT_THROTTLE_CLASSES"] = ["rest_framework.throttling.UserRateThrottle"]
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = {"user": "600/min"}

from config.env import validate_dev_sign_in  # noqa: E402

DEV_SIGN_IN_ENABLED = flag("DJANGO_DEV_SIGN_IN")
validate_dev_sign_in(DEV_SIGN_IN_ENABLED, DEBUG)

# Passwords. PBKDF2-SHA256 with a random salt per password is Django's default.
# It's listed here so the choice is visible. Django adds iterations in newer versions
# and upgrades each stored hash the next time that user signs in.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.PBKDF2PasswordHasher"]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"].update({"auth": "20/min", "login_username": "5/min"})
