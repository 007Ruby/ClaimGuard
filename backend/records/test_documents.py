import pytest
from django.db import IntegrityError
from django.utils import timezone

from records.models import DocumentVersion, Item


@pytest.fixture
def item(project):
    return Item.objects.create(project=project, type="document", title="Claim", occurred_at=timezone.now())


def test_draft_can_change(item):
    draft = DocumentVersion.objects.create(item=item, kind="claim", body="First")
    draft.body = "Second"
    draft.save()
    assert DocumentVersion.objects.get(pk=draft.pk).body == "Second"


def test_issuing_works_but_issued_version_cannot_change(item):
    version = DocumentVersion.objects.create(item=item, kind="claim", body="First")
    version.status = "issued"
    version.issued_at = timezone.now()
    version.save()
    version.body = "Edited"
    with pytest.raises(ValueError):
        version.save()


def test_version_numbers_are_unique_per_item(item):
    DocumentVersion.objects.create(item=item, kind="claim", body="First")
    with pytest.raises(IntegrityError):
        DocumentVersion.objects.create(item=item, kind="claim", body="Copy")
