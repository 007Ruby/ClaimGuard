from django.utils import timezone

from records.models import Item


def test_new_item_is_not_marked_not_relevant(project, user):
    item = Item.objects.create(
        project=project, type="manual", title="Site note", body="Details", created_by=user, occurred_at=timezone.now()
    )
    assert item.not_relevant is False
    assert item.body == "Details"
