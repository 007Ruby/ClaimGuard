import pytest
from django.db import IntegrityError

from projects.models import ProjectMembership


def test_membership_inherits_company(project, user, company):
    assert ProjectMembership.objects.create(project=project, user=user).company == company


def test_member_from_another_company_is_refused_when_the_policy_is_strict(project, other_project, settings):
    settings.PROJECT_MEMBERS_FROM_ANY_COMPANY = False
    with pytest.raises(ValueError):
        ProjectMembership.objects.create(project=project, user=other_project.owner)


def test_user_cannot_be_added_twice(project, user):
    ProjectMembership.objects.create(project=project, user=user)
    with pytest.raises(IntegrityError):
        ProjectMembership.objects.create(project=project, user=user)
