import pytest
from django.contrib.auth.hashers import identify_hasher
from django.db import IntegrityError
from django.test import override_settings

from accounts.models import User


def test_usernames_are_stored_in_lower_case(company):
    assert User.objects.create_user("Ruby.H", company).username == "ruby.h"


def test_usernames_are_unique_regardless_of_case(company):
    User.objects.create_user("ruby", company)
    with pytest.raises(IntegrityError):
        User.objects.create_user("RUBY", company)


def test_lookup_ignores_case(company):
    user = User.objects.create_user("ruby", company)
    assert User.objects.get_by_natural_key(" Ruby ") == user


@override_settings(PASSWORD_HASHERS=["django.contrib.auth.hashers.PBKDF2PasswordHasher"])
def test_password_is_stored_as_salted_pbkdf2(company):
    user = User.objects.create_user("ruby", company, password="a-long-test-password")
    assert identify_hasher(user.password).algorithm == "pbkdf2_sha256"
    assert "a-long-test-password" not in user.password
    assert user.check_password("a-long-test-password")


def test_same_password_gets_a_different_salt(company):
    first = User.objects.create_user("one", company, password="same-password-here")
    second = User.objects.create_user("two", company, password="same-password-here")
    assert first.password != second.password


def test_microsoft_ids_are_optional(company):
    assert User.objects.create_user("ruby", company).entra_user_id is None
