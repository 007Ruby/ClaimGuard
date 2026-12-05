from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from conftest import api_client


def test_make_staff_turns_access_on_and_off(user):
    out = StringIO()
    call_command("make_staff", user.username.upper(), stdout=out)
    user.refresh_from_db()
    assert user.is_staff and "is now Threadline staff" in out.getvalue()
    call_command("make_staff", user.username, "--remove", stdout=StringIO())
    user.refresh_from_db()
    assert not user.is_staff


def test_unknown_usernames_are_explained(db):
    with pytest.raises(CommandError, match="No account"):
        call_command("make_staff", "nobody")


def test_new_accounts_are_not_staff_and_the_app_is_told(user):
    assert user.is_staff is False
    assert api_client(user).get("/api/auth/me/").json()["is_staff"] is False
