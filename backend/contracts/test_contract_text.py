from pathlib import Path

import pytest

from conftest import api_client
from contracts.models import ContractChunk
from contracts.services import ingest_contract

FIXTURE = Path(__file__).resolve().parent / "fixtures" / "sama_buildco_contract.pdf"


@pytest.fixture
def contract(project, user):
    ingest_contract(user, project, FIXTURE.read_bytes(), "Contract")


def text(api, project):
    return api.get(f"/api/projects/{project.pk}/contract/text/").json()


def test_parts_and_clauses_come_in_document_order(manager_api, project, contract):
    parts = text(manager_api, project)["parts"]
    assert parts[0]["name"] == "Contract Agreement"
    assert any(part["name"].startswith("Part I") for part in parts)
    chunk_count = sum(len(part["chunks"]) for part in parts)
    assert chunk_count == ContractChunk.objects.filter(part__project=project).count()


def test_clause_text_and_numbers_are_included(manager_api, project, contract):
    chunks = [chunk for part in text(manager_api, project)["parts"] for chunk in part["chunks"]]
    claims = next(chunk for chunk in chunks if "20.1" in chunk["clause_refs"])
    assert claims["text"] and claims["id"]


def test_a_new_version_replaces_the_old_text(manager_api, project, user, contract):
    ingest_contract(user, project, FIXTURE.read_bytes(), "Contract")
    chunks = [chunk for part in text(manager_api, project)["parts"] for chunk in part["chunks"]]
    assert len({chunk["id"] for chunk in chunks}) == len(chunks)
    assert len(chunks) == ContractChunk.objects.filter(part__project=project, version__processing_status="ready").count()


def test_no_contract_gives_no_parts(manager_api, project):
    assert text(manager_api, project) == {"parts": []}


def test_non_members_get_404(manager_api, project, colleague, contract):
    assert api_client(colleague).get(f"/api/projects/{project.pk}/contract/text/").status_code == 404
