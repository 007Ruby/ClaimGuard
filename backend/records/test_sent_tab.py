import json
from datetime import date

import pytest
from django.utils import timezone

from assistant.context import ContextBuilder
from core.ai import FakeProvider
from projects.models import MailboxConnection
from records import services
from records.intake import receive_email

SENT = b"From: Ruby <ruby@example.com>\nTo: Omar <o@engineer.example>\nSubject: Our notice\nMessage-ID: <s1@x>\n\nNotice attached."
RECEIVED = b"From: Omar <o@engineer.example>\nTo: ruby@example.com\nSubject: Their letter\nMessage-ID: <r1@x>\n\nLetter."


class SaysNotRelevant(FakeProvider):
    def complete(self, instructions, input):
        self.instructions = instructions
        return json.dumps({"decision": "not_relevant", "reason": "Lunch."})


@pytest.fixture
def mailbox(project, user):
    return MailboxConnection.objects.create(project=project, user=user, address="ruby@example.com", connected_at=timezone.now())


def tabs(api, project):
    return {item["title"]: item["tab"] for item in api.get(f"/api/projects/{project.pk}/items/").json()}


def test_sent_emails_go_to_the_you_tab_even_once_filed(manager_api, project, user, mailbox):
    sent, _ = receive_email(mailbox, SENT)
    receive_email(mailbox, RECEIVED)
    assert tabs(manager_api, project) == {"Our notice": "you", "Their letter": "action"}
    services.link_item(user, sent, services.create_event(user, project, title="Delay"))
    assert tabs(manager_api, project)["Our notice"] == "you"


def test_a_sent_email_is_never_set_aside_by_the_ai(project, mailbox, monkeypatch):
    provider = SaysNotRelevant()
    monkeypatch.setattr("records.triage._available_provider", lambda: provider)
    sent, _ = receive_email(mailbox, SENT)
    sent.refresh_from_db()
    assert not sent.not_relevant and "confirmed this email is relevant" in provider.instructions


def test_received_emails_can_still_be_set_aside(project, mailbox, monkeypatch):
    monkeypatch.setattr("records.triage._available_provider", lambda: SaysNotRelevant())
    received, _ = receive_email(mailbox, RECEIVED)
    received.refresh_from_db()
    assert received.not_relevant


def test_items_say_whether_they_are_set_aside(manager_api, project, user):
    item = services.create_manual_item(user, project, "Lunch", "", date(2026, 11, 3))
    services.mark_not_relevant(user, item)
    assert manager_api.get(f"/api/projects/{project.pk}/items/").json()[0]["not_relevant"] is True


def test_the_chatbot_knows_which_waiting_emails_you_sent(project, user, mailbox):
    receive_email(mailbox, SENT)
    text = ContextBuilder(project, user, FakeProvider()).build("what's waiting?").text
    assert "email you sent to Omar <o@engineer.example>: Our notice" in text
