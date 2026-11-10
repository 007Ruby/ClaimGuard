import pytest

from accounts.models import Company, User
from projects.models import Project


@pytest.fixture
def company(db):
    return Company.objects.create(name="Gulf Contracting", entra_tenant_id="tenant-1")


@pytest.fixture
def user(company):
    return User.objects.create_user("oid-1", company, "ruby@gulf.test")


@pytest.fixture
def project(user):
    return Project.objects.create(owner=user, name="Marina Heights")


@pytest.fixture
def other_project(db):
    other = Company.objects.create(name="Other Co", entra_tenant_id="tenant-2")
    owner = User.objects.create_user("oid-2", other, "x@other.test")
    return Project.objects.create(owner=owner, name="Other Project")


@pytest.fixture
def colleague(company):
    """In the same company as user, but with no project access until added."""
    return User.objects.create_user("oid-colleague", company, "colleague@gulf.test")
