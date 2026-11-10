import pytest
from rest_framework.test import APIClient

from audit.models import AuditLog
from conftest import api_client
from projects.models import Project, ProjectMembership


def url(project, suffix=""):
    return f"/api/projects/{project.pk}/{suffix}"


def test_signed_out_requests_are_refused(db):
    assert APIClient().get("/api/projects/").status_code == 401


def test_creator_becomes_manager(user):
    response = api_client(user).post("/api/projects/", {"name": "New"}, format="json")
    assert response.status_code == 201
    assert response.json()["my_role"] == "manager"
    assert AuditLog.objects.filter(action="project.created").exists()


def test_owner_and_company_cannot_be_set_from_the_request(user, other_project):
    response = api_client(user).post(
        "/api/projects/",
        {"name": "New", "owner": str(other_project.owner.pk), "company": str(other_project.company.pk)},
        format="json",
    )
    created = Project.objects.get(pk=response.json()["id"])
    assert created.owner == user and created.company == user.company


def test_list_hides_projects_without_membership(manager_api, colleague):
    assert api_client(colleague).get("/api/projects/").json() == []
    assert len(manager_api.get("/api/projects/").json()) == 1


def test_company_admin_lists_all_company_projects(manager_api, colleague, other_project):
    colleague.role = "admin"
    colleague.save()
    names = [item["name"] for item in api_client(colleague).get("/api/projects/").json()]
    assert names == ["Marina Heights"]


def test_non_member_gets_404(manager_api, project, colleague):
    assert api_client(colleague).get(url(project)).status_code == 404


def test_other_company_gets_404(manager_api, project, other_project):
    assert api_client(other_project.owner).get(url(project)).status_code == 404


def test_member_cannot_edit_project(manager_api, project, colleague):
    ProjectMembership.objects.create(project=project, user=colleague)
    assert api_client(colleague).patch(url(project), {"name": "X"}, format="json").status_code == 403


def test_manager_edit_is_audited(manager_api, project):
    assert manager_api.patch(url(project), {"name": "Renamed"}, format="json").status_code == 200
    entry = AuditLog.objects.get(action="project.updated")
    assert entry.before_after["name"] == {"from": "Marina Heights", "to": "Renamed"}


def test_manager_adds_same_company_member(manager_api, project, colleague):
    response = manager_api.post(url(project, "members/"), {"user_id": str(colleague.pk)}, format="json")
    assert response.status_code == 201
    assert api_client(colleague).get(url(project)).status_code == 200


def test_other_companys_user_cannot_be_added(manager_api, project, other_project):
    response = manager_api.post(url(project, "members/"), {"user_id": str(other_project.owner.pk)}, format="json")
    assert response.status_code == 400


def test_adding_twice_is_refused(manager_api, project, colleague):
    manager_api.post(url(project, "members/"), {"user_id": str(colleague.pk)}, format="json")
    response = manager_api.post(url(project, "members/"), {"user_id": str(colleague.pk)}, format="json")
    assert response.status_code == 400


def test_member_cannot_add_members(manager_api, project, colleague, other_project):
    ProjectMembership.objects.create(project=project, user=colleague)
    response = api_client(colleague).post(url(project, "members/"), {"user_id": str(colleague.pk)}, format="json")
    assert response.status_code == 403


def test_last_manager_cannot_be_removed(manager_api, project, user):
    membership = project.memberships.get(user=user)
    assert manager_api.delete(url(project, f"members/{membership.pk}/")).status_code == 400


def test_removed_member_loses_access(manager_api, project, colleague):
    membership = ProjectMembership.objects.create(project=project, user=colleague)
    assert manager_api.delete(url(project, f"members/{membership.pk}/")).status_code == 204
    assert api_client(colleague).get(url(project)).status_code == 404
    assert AuditLog.objects.filter(action="project.member_removed").exists()


def test_company_users_are_limited_to_own_company(manager_api, colleague, other_project):
    emails = [item["email"] for item in manager_api.get("/api/company-users/").json()]
    assert sorted(emails) == ["colleague@gulf.test", "ruby@gulf.test"]


def test_changing_data_requires_a_csrf_token(user):
    client = APIClient(enforce_csrf_checks=True)
    client.force_login(user)
    assert client.post("/api/projects/", {"name": "New"}, format="json").status_code == 403
