from datetime import date

import pytest

from audit.models import AuditLog
from records import services
from records.models import AISuggestion, Event, ItemEventLink

pytestmark = pytest.mark.django_db


@pytest.fixture
def item(project, user):
    return services.create_manual_item(user, project, "Minutes of meeting 18", "Actions on four issues.", date(2026, 12, 1))


@pytest.fixture
def events(project):
    return [Event.objects.create(project=project, title=title) for title in ["Groundwater", "EI-044", "IPC 7"]]


def active(item):
    return sorted(link.event.title for link in item.event_links.filter(unlinked_at__isnull=True))


def test_files_a_record_under_several_events(user, item, events):
    added = services.file_item(user, item, events[:2])
    assert active(item) == ["EI-044", "Groundwater"] and len(added) == 2


def test_refiling_keeps_shared_events_and_ends_the_rest(user, item, events):
    services.file_item(user, item, events[:2])
    added = services.file_item(user, item, events[1:])
    assert active(item) == ["EI-044", "IPC 7"]
    assert [event.title for event in added] == ["IPC 7"]
    # The Groundwater link is kept as history, and EI-044 wasn't relinked.
    assert ItemEventLink.objects.filter(item=item).count() == 3
    entry = AuditLog.objects.filter(action="item.linked").order_by("-created_at").first()
    assert entry.before_after["previous_events"] == [str(events[0].pk)]


def test_removing_from_one_event_leaves_the_others(user, item, events):
    services.file_item(user, item, events)
    services.unlink_item(user, item, events[0])
    assert active(item) == ["EI-044", "IPC 7"]
    services.unlink_item(user, item)
    assert active(item) == []


def test_link_item_still_moves_a_record_to_one_event(user, item, events):
    services.file_item(user, item, events)
    services.link_item(user, item, events[2])
    assert active(item) == ["IPC 7"]


def test_a_suggestion_counts_as_accepted_only_for_the_same_events(user, project, item, events):
    ids = [str(event.pk) for event in events]
    agreed = AISuggestion.objects.create(
        project=project, item=item, type=AISuggestion.Type.EXISTING_EVENT, event=events[0], payload={"event_ids": ids},
    )
    services.file_item(user, item, events)
    agreed.refresh_from_db()
    assert agreed.status == AISuggestion.Status.ACCEPTED

    corrected = AISuggestion.objects.create(
        project=project, item=item, type=AISuggestion.Type.EXISTING_EVENT, event=events[0], payload={"event_ids": ids},
    )
    services.file_item(user, item, events[:1])
    corrected.refresh_from_db()
    assert corrected.status == AISuggestion.Status.REJECTED


def test_choosing_no_events_is_refused(user, item):
    with pytest.raises(ValueError):
        services.file_item(user, item, [])
