import pytest
from django.db import IntegrityError
from pgvector.django import CosineDistance

from contracts.models import EMBEDDING_DIMENSIONS, ContractChunk, ContractDocument, ContractDocumentVersion


def vector(position):
    values = [0.0] * EMBEDDING_DIMENSIONS
    values[position] = 1.0
    return values


@pytest.fixture
def version(project):
    document = ContractDocument.objects.create(project=project, title="General Conditions")
    return ContractDocumentVersion.objects.create(document=document, file_path="contract.pdf", sha256="abc")


def test_chunk_inherits_company_through_its_version(version, company):
    chunk = ContractChunk.objects.create(version=version, text="Clause text")
    assert chunk.company == company


def test_precedence_rank_is_unique_within_a_project(project):
    ContractDocument.objects.create(project=project, title="A", precedence_rank=1)
    with pytest.raises(IntegrityError):
        ContractDocument.objects.create(project=project, title="B", precedence_rank=1)


def test_unranked_documents_are_allowed(project):
    ContractDocument.objects.create(project=project, title="A")
    ContractDocument.objects.create(project=project, title="B")
    assert ContractDocument.objects.count() == 2


def test_nearest_chunk_is_found_by_embedding(version):
    near = ContractChunk.objects.create(version=version, text="Near", embedding=vector(0))
    ContractChunk.objects.create(version=version, text="Far", embedding=vector(1))
    result = ContractChunk.objects.order_by(CosineDistance("embedding", vector(0))).first()
    assert result == near
