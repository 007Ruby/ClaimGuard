from datetime import date

import pytest

from assistant.context import ContextBuilder
from core.ai import FakeProvider
from records import services
from records.models import AISuggestion


def build(project, user):
    return ContextBuilder(project, user, FakeProvider()).build("what's waiting?")


@pytest.fixture
def items(project, user):
    event = services.create_event(user, project, title="Late drawings")
    waiting = services.create_manual_item(user, project, "Groundwater at Building D", "Water at -4.2 m. " * 100, date(2026, 11, 27))
    filed = services.create_manual_item(user, project, "Filed note", "", date(2026, 11, 1))
    services.link_item(user, filed, event)
    noise = services.create_manual_item(user, project, "Lunch on Friday", "", date(2026, 11, 2))
    services.mark_not_relevant(user, noise)
    AISuggestion.objects.create(project=project, item=waiting, type="new_event", payload={"title": "Unforeseen groundwater"})
    return waiting


def test_only_waiting_items_are_included(project, user, items):
    text = build(project, user).text
    inbox = text[text.index("<inbox>"):text.index("</inbox>")]
    assert "Groundwater at Building D" in inbox
    assert "Filed note" not in inbox and "Lunch on Friday" not in inbox


def test_waiting_items_are_cited_trimmed_and_show_their_suggestion(project, user, items):
    context = build(project, user)
    source = next(s for s in context.sources.values() if s.item_id == str(items.pk))
    assert source.kind == "item" and source.event_id is None
    assert len(source.excerpt) <= 501 and source.excerpt.endswith("…")
    assert "(suggested new event: Unforeseen groundwater)" in context.text


def test_an_empty_inbox_adds_nothing(project, user):
    assert "<inbox>" not in build(project, user).text


def test_inbox_text_is_treated_as_evidence():
    from assistant.prompts import RULES

    assert "<records> and <inbox>" in RULES
