import json
from datetime import date

import pytest

from records import services
from records.models import AISuggestion, Event, Item
from records.triage import suggest_placement

pytestmark = pytest.mark.django_db


class Reply:
    """A provider that gives one fixed answer and remembers the instructions it was sent."""

    def __init__(self, answer):
        self.answer = answer
        self.instructions = ""

    def complete(self, instructions, input):
        self.instructions = instructions
        return json.dumps(self.answer)

    def embed(self, texts):
        return [[0.0] * 1536 for _ in texts]


@pytest.fixture
def events(project):
    # Listed newest first, so the oldest is E3 and the newest is E1.
    return [Event.objects.create(project=project, title=title) for title in ["Crane breakdown", "EI-044", "Groundwater"]]


@pytest.fixture
def minutes(project, user):
    return services.create_manual_item(user, project, "Minutes of meeting 18", "Actions on several issues.", date(2026, 12, 1))


def test_a_summary_can_name_several_events(minutes, events):
    provider = Reply({"decision": "existing_event", "events": ["E1", "E3", "E1", "E9"], "reason": "Covers both."})
    suggestion = suggest_placement(minutes, provider)
    assert suggestion.event.title == "Groundwater"
    assert suggestion.payload["event_ids"] == [str(events[2].pk), str(events[0].pk)]
    assert "never a new event for the summary itself" in provider.instructions


def test_a_single_event_answer_still_works(minutes, events):
    suggestion = suggest_placement(minutes, Reply({"decision": "existing_event", "event": "E2", "reason": "Same."}))
    assert suggestion.payload["event_ids"] == [str(events[1].pk)]


def test_keys_in_the_reason_become_titles(minutes, events):
    reply = {"decision": "existing_event", "events": ["E2"], "reason": "The same change recorded in E2, not [E1]."}
    suggestion = suggest_placement(minutes, Reply(reply))
    assert suggestion.reason == 'The same change recorded in "EI-044", not "Groundwater".'


def test_new_event_titles_are_asked_to_be_short(minutes, events):
    provider = Reply({"decision": "new_event", "title": "Access road", "description": "", "reason": "New."})
    suggest_placement(minutes, provider)
    assert "eight words or fewer" in provider.instructions


def test_a_reply_follows_every_event_its_parent_is_filed_under(project, user, minutes, events):
    services.file_item(user, minutes, events[:2])
    reply = Item.objects.create(
        project=project, type=Item.Type.EMAIL, title="RE: Minutes", body="Noted.", occurred_at=minutes.occurred_at,
        responds_to=minutes,
    )
    suggestion = suggest_placement(reply, Reply({"decision": "not_relevant", "reason": "Unused."}))
    assert suggestion.payload["event_ids"] == [str(events[0].pk), str(events[1].pk)]
    assert "these events" in suggestion.reason and suggestion.confidence == 1.0


def test_the_inbox_lists_every_suggested_event(manager_api, project, minutes, events):
    suggest_placement(minutes, Reply({"decision": "existing_event", "events": ["E3", "E1"], "reason": "Both."}))
    item = next(i for i in manager_api.get(f"/api/projects/{project.pk}/items/").json() if i["id"] == str(minutes.pk))
    assert [e["title"] for e in item["suggestion"]["events"]] == ["Crane breakdown", "Groundwater"]
    assert AISuggestion.objects.get(item=minutes).status == AISuggestion.Status.PENDING
