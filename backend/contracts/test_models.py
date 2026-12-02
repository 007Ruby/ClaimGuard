import pytest
from django.db import IntegrityError
from pgvector.django import CosineDistance

from contracts.models import ContractChunk, ContractDocument, ContractDocumentVersion
from core.ai import EMBEDDING_DIMENSIONS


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


def test_nearest_chunk_is_found_by_embedding(version):
    near = ContractChunk.objects.create(version=version, text="Near", embedding=vector(0))
    ContractChunk.objects.create(version=version, text="Far", embedding=vector(1))
    result = ContractChunk.objects.order_by(CosineDistance("embedding", vector(0))).first()
    assert result == near
