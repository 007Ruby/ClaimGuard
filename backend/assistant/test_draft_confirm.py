from datetime import date

import pytest

from assistant.chat import ask, draft_state
from conftest import api_client
from core.ai import FakeProvider
from projects.models import ProjectMembership
from records import services


class Scripted(FakeProvider):
    def complete(self, instructions, input):
        return "Dear Omar, please issue the drawings."


@pytest.fixture
def event(project, user, manager_api):
    event = services.create_event(user, project, title="Late basement MEP drawings", description="MEP drawings late.")
    item = services.create_manual_item(user, project, "RFI-023 basement MEP drawings", "Outstanding", date(2026, 10, 1))
    services.link_item(user, item, event)
    return event


def test_a_skill_without_an_event_suggests_the_closest_and_waits(project, user, event):
    _, reply, draft = ask(user, project, Scripted(), "Chase the basement MEP drawings", skill_key="follow_up")
    state = draft_state(draft)
    assert state["confirmed"] is False and state["event_id"] == str(event.pk)
    assert not draft.event_links.exists() and reply.draft == draft


def test_with_nothing_related_the_answer_stays_in_chat(project, user, event):
    _, reply, draft = ask(user, project, Scripted(), "zzz qqq", skill_key="rfi")
    assert draft is None and reply.draft is None


def test_an_attached_event_is_already_confirmed(project, user, event):
    _, _, draft = ask(user, project, Scripted(), "Draft it", skill_key="rfi", event_ids=[event.pk])
    assert draft_state(draft)["confirmed"] is True


def test_confirming_files_the_draft_and_accepts_the_suggestion(manager_api, project, user, event):
    _, _, draft = ask(user, project, Scripted(), "Chase the basement MEP drawings", skill_key="follow_up")
    response = manager_api.post(f"/api/projects/{project.pk}/chats/drafts/{draft.pk}/confirm/", {"event_id": str(event.pk)}, format="json")
    assert response.json() == {**draft_state(draft), "confirmed": True}
    assert draft.suggestions.get().status == "accepted"
    timeline = manager_api.get(f"/api/projects/{project.pk}/events/{event.pk}/").json()["timeline"]
    assert any(entry["id"] == str(draft.pk) for entry in timeline)


def test_choosing_another_event_rejects_the_suggestion(manager_api, project, user, event):
    other = services.create_event(user, project, title="Other")
    _, _, draft = ask(user, project, Scripted(), "Chase the basement MEP drawings", skill_key="follow_up")
    manager_api.post(f"/api/projects/{project.pk}/chats/drafts/{draft.pk}/confirm/", {"event_id": str(other.pk)}, format="json")
    assert draft.suggestions.get().status == "rejected"
    assert draft_state(draft)["event_id"] == str(other.pk)


def test_only_the_drafts_author_can_confirm_it(manager_api, project, user, colleague, event):
    _, _, draft = ask(user, project, Scripted(), "Chase the basement MEP drawings", skill_key="follow_up")
    ProjectMembership.objects.create(project=project, user=colleague)
    response = api_client(colleague).post(f"/api/projects/{project.pk}/chats/drafts/{draft.pk}/confirm/", {"event_id": str(event.pk)}, format="json")
    assert response.status_code == 404


def test_reopening_a_chat_shows_the_draft_still_waiting(manager_api, project, event):
    body = manager_api.post(f"/api/projects/{project.pk}/chats/", {"message": "Chase the basement MEP drawings", "skill": "follow_up"}, format="json").json()
    assert body["draft"]["confirmed"] is False
    thread = manager_api.get(f"/api/projects/{project.pk}/chats/{body['thread_id']}/").json()
    assert thread["messages"][1]["draft"]["confirmed"] is False
