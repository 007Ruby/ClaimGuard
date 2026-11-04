from django.conf import settings
from django.db import models
from pgvector.django import HnswIndex, VectorField

from core.models import CompanyOwnedModel, ProjectOwnedModel

# Must match the embedding model chosen for contract search.
EMBEDDING_DIMENSIONS = 1536


class ContractDocument(ProjectOwnedModel):
    class DocType(models.TextChoices):
        PARTICULAR_CONDITIONS = "particular_conditions", "Particular Conditions"
        GENERAL_CONDITIONS = "general_conditions", "General Conditions"
        SPECIFICATION = "specification", "Specification"
        AMENDMENT = "amendment", "Amendment"
        OTHER = "other", "Other"

    doc_type = models.CharField(max_length=30, choices=DocType.choices, default=DocType.OTHER)
    title = models.CharField(max_length=300)
    precedence_rank = models.PositiveIntegerField(null=True, blank=True, help_text="1 takes priority.")
    rank_confirmed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+")

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["project", "precedence_rank"],
                condition=models.Q(precedence_rank__isnull=False),
                name="unique_precedence_per_project",
            )
        ]


class ContractDocumentVersion(CompanyOwnedModel):
    company_parent = "document"

    class ProcessingStatus(models.TextChoices):
        PENDING = "pending", "Waiting to be processed"
        PROCESSING = "processing", "Processing"
        READY = "ready", "Ready"
        FAILED = "failed", "Could not be read"

    document = models.ForeignKey(ContractDocument, on_delete=models.CASCADE, related_name="versions")
    version = models.PositiveIntegerField(default=1)
    file_path = models.CharField(max_length=500)
    sha256 = models.CharField(max_length=64)
    processing_status = models.CharField(max_length=12, choices=ProcessingStatus.choices, default=ProcessingStatus.PENDING)
    processing_error = models.TextField(blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["document", "version"], name="unique_contract_version")]


class ContractChunk(CompanyOwnedModel):
    company_parent = "version"

    version = models.ForeignKey(ContractDocumentVersion, on_delete=models.CASCADE, related_name="chunks")
    clause_ref = models.CharField(max_length=100, blank=True)
    heading = models.CharField(max_length=300, blank=True)
    text = models.TextField()
    embedding = VectorField(dimensions=EMBEDDING_DIMENSIONS, null=True)

    class Meta:
        indexes = [
            HnswIndex(
                name="chunk_embedding_idx",
                fields=["embedding"],
                m=16,
                ef_construction=64,
                opclasses=["vector_cosine_ops"],
            )
        ]
