import pytest

from accounts.models import Company, User
from accounts.provisioning import (
    PERSONAL_ACCOUNT_TENANT,
    DisabledAccountError,
    PersonalAccountError,
    provision_user,
)

pytestmark = pytest.mark.django_db


def claims(oid="oid-1", tid="tenant-1", email="ruby@gulf.test", name="Ruby"):
    return {"oid": oid, "tid": tid, "preferred_username": email, "name": name}


def test_first_user_creates_company_as_admin():
    user = provision_user(claims())
    assert user.role == User.Role.ADMIN
    assert user.company.name == "gulf.test"


def test_second_user_joins_company_as_member():
    first = provision_user(claims())
    second = provision_user(claims(oid="oid-2"))
    assert second.company == first.company
    assert second.role == User.Role.MEMBER


def test_different_tenants_get_different_companies():
    assert provision_user(claims()).company != provision_user(claims(oid="oid-2", tid="tenant-2")).company


def test_repeat_sign_in_updates_details_without_duplicates():
    provision_user(claims())
    user = provision_user(claims(email="new@gulf.test", name="Ruby H"))
    assert (user.email, user.display_name) == ("new@gulf.test", "Ruby H")
    assert User.objects.count() == 1 and Company.objects.count() == 1


def test_repeat_sign_in_keeps_admin_role():
    provision_user(claims())
    assert provision_user(claims()).role == User.Role.ADMIN


def test_personal_account_is_rejected():
    with pytest.raises(PersonalAccountError):
        provision_user(claims(tid=PERSONAL_ACCOUNT_TENANT))
    assert not User.objects.exists()


def test_missing_identity_is_rejected():
    with pytest.raises(PersonalAccountError):
        provision_user({"preferred_username": "a@b.test"})


def test_disabled_user_is_rejected():
    user = provision_user(claims())
    User.objects.filter(pk=user.pk).update(is_active=False)
    with pytest.raises(DisabledAccountError):
        provision_user(claims())
