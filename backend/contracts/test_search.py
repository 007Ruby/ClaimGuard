from pathlib import Path

import pytest

from contracts.models import ContractChunk, ContractPart
from contracts.search import FullContract, HybridSearch, contract_strategy
from contracts.services import ingest_contract
from core.ai import FakeProvider
from projects.services import create_project

FIXTURE = Path(__file__).parent / "fixtures" / "sama_buildco_contract.pdf"


@pytest.fixture
def contract(project, user):
    return ingest_contract(user, project, FIXTURE.read_bytes(), "SAMA contract")


def refs(passages):
    return {ref for passage in passages for ref in passage.clause_refs}


def test_exact_clause_numbers_are_always_found(project, contract):
    assert "20.1" in refs(HybridSearch().passages(project, "What does 20.1 say?"))


def test_keywords_find_clauses_without_numbers(project, contract):
    passages = HybridSearch().passages(project, "delay damages rate per day")
    assert any("Delay Damages" in passage.text for passage in passages)


def test_meaning_search_uses_embeddings(project, contract):
    passages = HybridSearch(FakeProvider()).passages(project, "late payment financing charges")
    assert "14.8" in refs(passages)
    assert not ContractChunk.objects.filter(embedding__isnull=True).exists()


def test_amendments_come_with_the_clause_they_amend(project, contract):
    passages = HybridSearch().passages(project, "When must interim certificates be paid under 14.7?")
    parts = {passage.part for passage in passages if "14.7" in passage.clause_refs}
    assert {"Part I — General Conditions of Contract", "Part II — Particular Conditions of Contract"} <= parts


def test_order_follows_the_confirmed_priority(project, contract):
    ContractPart.objects.filter(project=project, name__startswith="Part II").update(precedence_rank=1)
    ContractPart.objects.filter(project=project, name__startswith="Part I —").update(precedence_rank=2)
    passages = [p for p in HybridSearch().passages(project, "14.7") if "14.7" in p.clause_refs]
    assert passages[0].part.startswith("Part II")
    ContractPart.objects.filter(project=project).update(precedence_rank=None)
    ContractPart.objects.filter(project=project, name__startswith="Part I —").update(precedence_rank=1)
    passages = [p for p in HybridSearch().passages(project, "14.7") if "14.7" in p.clause_refs]
    assert passages[0].part.startswith("Part I")


def test_results_stay_inside_the_project(project, contract, user):
    other = create_project(user, name="Other")
    assert HybridSearch(FakeProvider()).passages(other, "20.1 claims notice") == []


def test_superseded_versions_are_not_searched(project, contract, user):
    ingest_contract(user, project, FIXTURE.read_bytes(), "SAMA contract")
    passages = FullContract().passages(project, "")
    assert len(passages) == ContractChunk.objects.filter(version__version=2).count()


def test_full_mode_returns_the_whole_contract(project, contract, settings):
    settings.CONTRACT_CONTEXT_MODE = "full"
    assert isinstance(contract_strategy(None), FullContract)
    assert len(contract_strategy(None).passages(project, "anything")) == ContractChunk.objects.count()


def test_a_question_with_no_useful_words_returns_nothing(project, contract):
    assert HybridSearch().passages(project, "and the") == []
