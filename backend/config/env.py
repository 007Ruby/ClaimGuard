"""Small helpers for reading settings from environment variables."""
import os

from django.core.exceptions import ImproperlyConfigured


def required(name):
    value = os.environ.get(name)
    if not value:
        raise ImproperlyConfigured(f"Set {name} in backend/.env (see backend/.env.example).")
    return value


def flag(name, default=False):
    value = os.environ.get(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def csv_list(name):
    return [part.strip() for part in os.environ.get(name, "").split(",") if part.strip()]


def validate_dev_sign_in(enabled, debug):
    """Stop the app from starting if development sign-in could reach production."""
    if enabled and not debug:
        raise ImproperlyConfigured("DJANGO_DEV_SIGN_IN can only be used with DJANGO_DEBUG=true.")
