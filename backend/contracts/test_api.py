from pathlib import Path

import pytest

from audit.models import AuditLog
from conftest import api_client
from contracts.models import ContractPart
from contracts.services import ingest_contract
from projects.models import ProjectMembership

FIXTURE = Path(__file__).parent / "fixtures" / "sama_buildco_contract.pdf"


@pytest.fixture
def contract(project, user, manager_api):
    return ingest_contract(user, project, FIXTURE.read_bytes(), "SAMA contract")


def url(project, suffix=""):
    return f"/api/projects/{project.pk}/contract/{suffix}"


def test_members_see_parts_and_documents(manager_api, project, contract):
    body = manager_api.get(url(project)).json()
    assert body["documents"] == [{"title": "SAMA contract", "version": 1, "status": "ready", "error": ""}]
    assert all(part["precedence_rank"] is None for part in body["parts"])
    assert body["can_manage"] is True


def test_non_members_get_404(manager_api, project, contract, colleague):
    assert api_client(colleague).get(url(project)).status_code == 404


def test_manager_sets_the_order(manager_api, project, contract):
    parts = list(ContractPart.objects.filter(project=project).order_by("position"))
    order = [str(parts[2].pk), str(parts[1].pk)]
    assert manager_api.post(url(project, "order/"), {"part_ids": order}, format="json").status_code == 204
    ranks = dict(ContractPart.objects.values_list("pk", "precedence_rank"))
    assert (ranks[parts[2].pk], ranks[parts[1].pk], ranks[parts[0].pk]) == (1, 2, None)
    assert AuditLog.objects.filter(action="contract.priority_set").exists()


def test_order_can_be_changed_again_without_conflicts(manager_api, project, contract):
    ids = [str(pk) for pk in ContractPart.objects.filter(project=project).values_list("pk", flat=True)]
    manager_api.post(url(project, "order/"), {"part_ids": ids}, format="json")
    assert manager_api.post(url(project, "order/"), {"part_ids": ids[::-1]}, format="json").status_code == 204


def test_ordinary_member_cannot_set_the_order(manager_api, project, contract, colleague):
    ProjectMembership.objects.create(project=project, user=colleague)
    assert api_client(colleague).post(url(project, "order/"), {"part_ids": []}, format="json").status_code == 403


@pytest.mark.parametrize("bad", ["not a list", ["unknown-id"], "duplicate"])
def test_invalid_orders_are_refused(manager_api, project, contract, bad):
    if bad == "duplicate":
        first = str(ContractPart.objects.filter(project=project).first().pk)
        bad = [first, first]
    assert manager_api.post(url(project, "order/"), {"part_ids": bad}, format="json").status_code == 400
