import json
from datetime import date
from pathlib import Path

import pytest

from contracts.services import ingest_contract
from core.ai import AIServiceError, FakeProvider
from records import services
from records.due_dates import MAX_SUGGESTIONS, suggest_due_dates
from records.models import AISuggestion

FIXTURE = Path(__file__).resolve().parent.parent / "contracts" / "fixtures" / "sama_buildco_contract.pdf"
QUOTE = "not later than 28 days after it became aware"


class Scripted(FakeProvider):
    def __init__(self, reply):
        self.reply, self.calls = reply, []

    def complete(self, instructions, input):
        self.calls.append(input)
        if isinstance(self.reply, Exception):
            raise self.reply
        return self.reply if isinstance(self.reply, str) else json.dumps({"due_dates": self.reply})


@pytest.fixture
def event(project, user):
    ingest_contract(user, project, FIXTURE.read_bytes(), "Contract")
    event = services.create_event(user, project, title="Contractor's claims: late drawings", description="Notice of claim needed")
    item = services.create_manual_item(user, project, "Drawings late, delay to pour", "Became aware of delay.", date(2026, 11, 3))
    services.link_item(user, item, event)
    return event


def clause_key(provider, ref="20.1"):
    """The key the prompt gave the passage containing a clause number."""
    for line in provider.calls[0].splitlines():
        if line.startswith("[C") and f"{ref} " in line:
            return line[1:line.index("]")]
    raise AssertionError(f"{ref} wasn't offered")


def propose(event, **overrides):
    """Ask once to learn the keys, then reply with a proposal that uses them."""
    probe = Scripted([])
    suggest_due_dates(event, probe)
    proposal = {"action": "Give notice of claim", "start_record": "I1", "clause": clause_key(probe), "quote": QUOTE,
                "period_days": 28, "day_basis": "calendar", "reason": "The delay started the notice period.", **overrides}
    provider = Scripted([proposal])
    return suggest_due_dates(event, provider), provider


def test_a_checked_suggestion_is_saved_with_its_sources(event):
    created, _ = propose(event)
    suggestion = created[0]
    assert suggestion.type == "due_date" and suggestion.status == "pending" and suggestion.item.title.startswith("Drawings late")
    assert suggestion.payload["start_date"] == "2026-11-03" and suggestion.payload["quote"] == QUOTE
    assert "20.1" in suggestion.payload["clause_label"] and suggestion.payload["chunk_id"]


@pytest.mark.parametrize("overrides", [
    {"quote": "not later than 30 days after it became aware"},
    {"quote": "submit a fully detailed claim within 42 days", "period_days": 28},
    {"quote": "as soon as practicable"},
    {"start_record": "I9"},
    {"clause": "C99"},
    {"period_days": "28"},
    {"period_days": 0},
    {"day_basis": "business"},
    {"action": ""},
])
def test_made_up_or_incomplete_suggestions_are_dropped(event, overrides):
    created, _ = propose(event, **overrides)
    assert created == []


def test_the_same_due_date_is_never_suggested_twice(event, user):
    first, _ = propose(event)
    services.dismiss_due_date(user, first[0], "Not needed")
    again, _ = propose(event)
    assert again == [] and AISuggestion.objects.filter(type="due_date").count() == 1


def test_a_confirmed_due_date_is_not_suggested_again(event, user):
    first, _ = propose(event)
    services.confirm_due_date(user, first[0])
    again, _ = propose(event)
    assert again == []


def test_existing_due_dates_and_evidence_rules_reach_the_ai(event, user):
    services.add_deadline(user, event, action="Submit detailed claim", start_date=date(2026, 11, 3), period_days=42)
    _, provider = propose(event)
    assert "Submit detailed claim: 42 days" in provider.calls[0] and "<records>" in provider.calls[0]


def test_at_most_five_are_saved(event):
    probe = Scripted([])
    suggest_due_dates(event, probe)
    proposals = [{"action": f"Step {n}", "start_record": "I1", "clause": clause_key(probe), "quote": QUOTE,
                  "period_days": 28, "day_basis": "calendar"} for n in range(8)]
    created = suggest_due_dates(event, Scripted(proposals))
    assert len(created) <= MAX_SUGGESTIONS


@pytest.mark.parametrize("reply", ["not json", "{\"due_dates\": \"x\"}", AIServiceError("down")])
def test_failures_create_nothing(event, reply):
    assert suggest_due_dates(event, Scripted(reply)) == []


def test_an_event_without_records_doesnt_ask_the_ai(project, user):
    provider = Scripted([])
    assert suggest_due_dates(services.create_event(user, project, title="Empty"), provider) == []
    assert provider.calls == []
