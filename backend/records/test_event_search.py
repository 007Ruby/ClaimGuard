from datetime import date

import pytest

from core.ai import FakeProvider
from projects.services import create_project
from records import services
from records.event_search import embedding_text, refresh_event_embeddings, similar_events


class CountingProvider(FakeProvider):
    def __init__(self):
        self.embedded = 0

    def embed(self, texts):
        self.embedded += len(texts)
        return super().embed(texts)


@pytest.fixture
def events(project, user):
    crane = services.create_event(user, project, title="Tower crane breakdown", description="")
    payment = services.create_event(user, project, title="IPC 5 paid late", description="Interim payment overdue")
    item = services.create_manual_item(user, project, "Crane slew brake failed inspection", "", date(2026, 11, 1))
    services.link_item(user, item, crane)
    return crane, payment


def test_text_includes_title_description_and_record_titles(events):
    crane, _ = events
    assert embedding_text(crane, ["Crane slew brake failed inspection"]) == (
        "Tower crane breakdown\nRecords: Crane slew brake failed inspection"
    )


def test_only_changed_events_are_re_embedded(project, events):
    provider = CountingProvider()
    assert refresh_event_embeddings(project, provider) == 2
    assert refresh_event_embeddings(project, provider) == 0
    crane, _ = events
    crane.description = "TC-2 out of service"
    crane.save()
    assert refresh_event_embeddings(project, provider) == 1


def test_linking_a_record_changes_the_events_text(project, user, events):
    provider = CountingProvider()
    refresh_event_embeddings(project, provider)
    _, payment = events
    item = services.create_manual_item(user, project, "Financing charges letter", "", date(2026, 11, 2))
    services.link_item(user, item, payment)
    assert refresh_event_embeddings(project, provider) == 1


def test_closest_event_comes_first(project, events):
    crane, _ = events
    assert similar_events(project, "crane brake inspection failed", FakeProvider())[0] == crane


def test_unrelated_questions_find_nothing(project, events):
    assert similar_events(project, "zzz qqq", FakeProvider()) == []


def test_other_projects_events_are_never_returned(project, user, events):
    other = create_project(user, name="Other")
    assert similar_events(other, "Tower crane breakdown", FakeProvider()) == []
