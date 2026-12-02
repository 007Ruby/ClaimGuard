import pytest
from django.db import IntegrityError

from contracts.models import ContractChunk, ContractDocument, ContractDocumentVersion, ContractPart


@pytest.fixture
def document(project):
    return ContractDocument.objects.create(project=project, title="Contract")


def part(project, document, name, position, rank=None):
    return ContractPart.objects.create(project=project, document=document, name=name, position=position, precedence_rank=rank)


def test_parts_can_be_left_unranked(project, document):
    part(project, document, "General Conditions", 1)
    part(project, document, "Particular Conditions", 2)
    assert ContractPart.objects.filter(precedence_rank__isnull=True).count() == 2


def test_ranks_are_unique_within_a_project(project, document):
    part(project, document, "A", 1, rank=1)
    with pytest.raises(IntegrityError):
        part(project, document, "B", 2, rank=1)


def test_part_names_are_unique_within_a_document(project, document):
    part(project, document, "A", 1)
    with pytest.raises(IntegrityError):
        part(project, document, "A", 2)


def test_chunks_record_every_clause_they_cover(project, document, company):
    version = ContractDocumentVersion.objects.create(document=document, file_path="c.pdf", sha256="x")
    general = part(project, document, "General Conditions", 1)
    chunk = ContractChunk.objects.create(version=version, part=general, clause_refs=["14.6", "14.9"], text="Retention")
    assert ContractChunk.objects.filter(clause_refs__overlap=["14.9"]).get() == chunk
    assert chunk.company == company
