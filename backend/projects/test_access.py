import pytest
from rest_framework.exceptions import NotFound, PermissionDenied

from projects.access import can_manage, get_manageable_project, get_member_project
from projects.models import ProjectMembership


@pytest.fixture
def membership(project, user):
    return ProjectMembership.objects.create(project=project, user=user, role="manager")


def test_member_reaches_project(project, user, membership):
    assert get_member_project(user, project.pk) == project


def test_same_company_non_member_gets_not_found(project, colleague, membership):
    with pytest.raises(NotFound):
        get_member_project(colleague, project.pk)


def test_other_company_gets_not_found(project, other_project, membership):
    with pytest.raises(NotFound):
        get_member_project(other_project.owner, project.pk)


def test_company_admin_still_needs_membership_for_records(project, colleague, membership):
    colleague.role = "admin"
    with pytest.raises(NotFound):
        get_member_project(colleague, project.pk)


def test_ordinary_member_cannot_manage(project, colleague, membership):
    ProjectMembership.objects.create(project=project, user=colleague)
    assert not can_manage(colleague, project)
    with pytest.raises(PermissionDenied):
        get_manageable_project(colleague, project.pk)


def test_non_member_cannot_see_a_project_to_manage_it(project, colleague, membership):
    with pytest.raises(NotFound):
        get_manageable_project(colleague, project.pk)


def test_company_admin_can_manage_without_membership(project, colleague, membership):
    colleague.role = "admin"
    assert get_manageable_project(colleague, project.pk) == project


def test_admin_of_another_company_cannot_manage(project, other_project, membership):
    owner = other_project.owner
    owner.role = "admin"
    with pytest.raises(NotFound):
        get_manageable_project(owner, project.pk)
