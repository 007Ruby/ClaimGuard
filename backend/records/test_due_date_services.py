from datetime import date

import pytest

from audit.models import AuditLog
from records import services
from records.models import AISuggestion


@pytest.fixture
def suggestion(project, user):
    event = services.create_event(user, project, title="Late drawings")
    item = services.create_manual_item(user, project, "Notice sent", "", date(2026, 11, 3))
    services.link_item(user, item, event)
    return AISuggestion.objects.create(
        project=project, event=event, item=item, type=AISuggestion.Type.DUE_DATE, reason="20.1 sets 28 days.",
        payload={"action": "Give notice of claim", "start_date": "2026-11-03", "period_days": 28, "day_basis": "calendar",
                 "chunk_id": None, "clause_label": "Part I, 20.1 Contractor's Claims", "quote": "not later than 28 days"},
    )


def test_confirming_copies_the_sources_onto_the_due_date(user, suggestion):
    deadline = services.confirm_due_date(user, suggestion)
    assert deadline.due_date == date(2026, 12, 1) and deadline.confirmed_by == user
    assert deadline.source_item == suggestion.item and deadline.suggestion == suggestion
    assert deadline.source_label == "Part I, 20.1 Contractor's Claims" and deadline.source_quote == "not later than 28 days"
    suggestion.refresh_from_db()
    assert suggestion.status == "accepted" and suggestion.decided_by == user


def test_the_person_can_change_details_before_confirming(user, suggestion):
    deadline = services.confirm_due_date(user, suggestion, period_days=14, action="Notice")
    assert deadline.due_date == date(2026, 11, 17) and deadline.action == "Notice"
    assert AuditLog.objects.get(action="due_date.suggestion_confirmed").before_after["changed"] == ["action", "period_days"]


def test_dismissing_keeps_the_reason(user, suggestion):
    services.dismiss_due_date(user, suggestion, "Notice already given in October")
    suggestion.refresh_from_db()
    assert suggestion.status == "rejected" and suggestion.payload["dismissed_reason"] == "Notice already given in October"
