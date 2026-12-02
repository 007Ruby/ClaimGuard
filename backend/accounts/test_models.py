import pytest
from django.db import IntegrityError

from accounts.models import Company, User


@pytest.fixture
def company(db):
    return Company.objects.create(name="Gulf Contracting", entra_tenant_id="tenant-1")


def test_user_without_a_password_cannot_sign_in(company):
    user = User.objects.create_user("oid-1", company, "a@gulf.test")
    assert not user.has_usable_password()


def test_new_user_defaults_to_member(company):
    assert User.objects.create_user("oid-1", company).role == User.Role.MEMBER


def test_microsoft_user_id_is_unique(company):
    User.objects.create_user("oid-1", company)
    with pytest.raises(IntegrityError):
        User.objects.create_user("oid-1", company)


def test_tenant_id_is_unique(company):
    with pytest.raises(IntegrityError):
        Company.objects.create(name="Other", entra_tenant_id="tenant-1")
