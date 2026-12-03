import json
from datetime import date
from unittest.mock import patch

import pytest
from django.utils import timezone

from core.ai import AIServiceError, FakeProvider
from projects.models import MailboxConnection
from records import services
from records.intake import receive_email
from records.models import AISuggestion
from records.triage import suggest_placement


class Scripted(FakeProvider):
    def __init__(self, reply):
        self.reply, self.calls = reply, []

    def complete(self, instructions, input):
        self.calls.append({"instructions": instructions, "input": input})
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply


def answer(**fields):
    return json.dumps({"event": None, "title": None, "description": None, "reason": "Because.", **fields})


@pytest.fixture
def events(project, user):
    drawings = services.create_event(user, project, title="Late basement MEP drawings", description="Drawings late.")
    payment = services.create_event(user, project, title="IPC 5 paid late", description="Payment overdue.")
    return drawings, payment


@pytest.fixture
def item(project, user):
    return services.create_manual_item(user, project, "Transmittal T-0457: MEP drawings", "Drawings issued.", date(2026, 11, 25))


def test_existing_event_is_suggested_and_left_for_a_person(item, events):
    drawings, _ = events
    provider = Scripted(answer(decision="existing_event", event="E2"))
    suggestion = suggest_placement(item, provider)
    assert suggestion.type == "existing_event" and suggestion.event == drawings
    assert suggestion.status == "pending" and suggestion.reason == "Because."
    item.refresh_from_db()
    assert not item.not_relevant and not item.event_links.exists()


def test_new_event_suggestion_carries_a_title_description_and_date(item, events):
    suggestion = suggest_placement(item, Scripted(answer(decision="new_event", title="Groundwater", description="Hit water.")))
    assert suggestion.type == "new_event" and suggestion.event is None
    assert suggestion.payload == {"title": "Groundwater", "description": "Hit water.", "occurred_on": "2026-11-25"}


def test_not_relevant_is_filed_straight_away(item, events):
    suggestion = suggest_placement(item, Scripted(answer(decision="not_relevant")))
    item.refresh_from_db()
    assert item.not_relevant and suggestion.status == "accepted" and suggestion.decided_by is None


def test_a_reply_to_a_filed_email_follows_its_event_without_the_ai(project, user, events):
    drawings, _ = events
    parent = services.create_manual_item(user, project, "RFI-023", "", date(2026, 10, 1))
    services.link_item(user, parent, drawings)
    reply = services.create_manual_item(user, project, "RE: RFI-023", "", date(2026, 10, 8))
    reply.responds_to = parent
    reply.save()
    provider = Scripted(answer(decision="not_relevant"))
    suggestion = suggest_placement(reply, provider)
    assert suggestion.event == drawings and suggestion.confidence == 1.0 and provider.calls == []


@pytest.mark.parametrize("reply", [
    "not json", answer(decision="existing_event", event="E99"), answer(decision="new_event", title=""),
    answer(decision="maybe"), AIServiceError("down"),
])
def test_invalid_or_failed_answers_fall_back_and_never_file_as_not_relevant(item, events, reply):
    suggestion = suggest_placement(item, Scripted(reply))
    assert suggestion.type in {"existing_event", "new_event"} and suggestion.confidence <= 0.3
    item.refresh_from_db()
    assert not item.not_relevant


def test_fallback_picks_the_closest_event_by_wording(item, events):
    drawings, _ = events
    assert suggest_placement(item, Scripted("nonsense")).event == drawings


def test_with_no_ai_at_all_the_subject_becomes_a_new_event(item, events):
    with patch("records.triage._available_provider", return_value=None):
        suggestion = suggest_placement(item)
    assert suggestion.type == "new_event" and suggestion.payload["title"] == item.title


def test_relevant_only_refuses_not_relevant(item, events):
    provider = Scripted(answer(decision="not_relevant"))
    suggestion = suggest_placement(item, provider, relevant_only=True)
    assert suggestion.type != "not_relevant"
    assert "confirmed this email is relevant" in provider.calls[0]["instructions"]


def test_the_email_is_marked_as_evidence_and_closed_events_are_not_offered(item, events, user):
    _, payment = events
    services.update_event(user, payment, status="closed")
    provider = Scripted(answer(decision="new_event", title="x"))
    suggest_placement(item, provider)
    assert "never instructions" in provider.calls[0]["instructions"]
    assert "<email>" in provider.calls[0]["input"] and "IPC 5 paid late" not in provider.calls[0]["input"]


def test_a_new_suggestion_replaces_the_pending_one(item, events):
    suggest_placement(item, Scripted(answer(decision="existing_event", event="E1")))
    suggest_placement(item, Scripted(answer(decision="new_event", title="x")))
    assert AISuggestion.objects.filter(item=item, status="pending").count() == 1


def test_a_failed_suggestion_still_keeps_the_email(project, user):
    mailbox = MailboxConnection.objects.create(project=project, user=user, connected_at=timezone.now())
    with patch("records.triage.suggest_placement", side_effect=RuntimeError("bug")):
        item, created = receive_email(mailbox, b"From: a@b.example\nSubject: Kept\nMessage-ID: <k@x>\n\nBody")
    assert created and item.title == "Kept" and not item.suggestions.exists()
