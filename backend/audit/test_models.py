import pytest

from audit.models import AuditLog


@pytest.fixture
def entry(user, company):
    return AuditLog.objects.create(
        company=company, actor_user=user, action="email.sent", entity_type="item", entity_id="1"
    )


def test_entry_cannot_be_changed(entry):
    entry.action = "changed"
    with pytest.raises(ValueError):
        entry.save()


def test_entry_cannot_be_deleted(entry):
    with pytest.raises(ValueError):
        entry.delete()
    assert AuditLog.objects.count() == 1
