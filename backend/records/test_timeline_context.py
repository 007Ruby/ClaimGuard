from datetime import date

import pytest
from django.utils import timezone

from projects.models import MailboxConnection
from records import services
from records.models import EmailDetail, Event, Item

pytestmark = pytest.mark.django_db


@pytest.fixture
def events(project):
    return [Event.objects.create(project=project, title=title) for title in ["Groundwater", "EI-044", "IPC 7"]]


def timeline(api, project, event):
    return {entry["title"]: entry for entry in api.get(f"/api/projects/{project.pk}/events/{event.pk}/").json()["timeline"]}


def test_each_record_lists_the_other_events_it_is_filed_under(manager_api, project, user, events):
    minutes = services.create_manual_item(user, project, "Minutes 18", "", date(2026, 12, 1))
    note = services.create_manual_item(user, project, "Site note", "", date(2026, 12, 2))
    services.file_item(user, minutes, events)
    services.file_item(user, note, events[:1])
    entries = timeline(manager_api, project, events[0])
    assert [e["title"] for e in entries["Minutes 18"]["also_in"]] == ["EI-044", "IPC 7"]
    assert entries["Site note"]["also_in"] == []
    assert [e["title"] for e in timeline(manager_api, project, events[1])["Minutes 18"]["also_in"]] == ["Groundwater", "IPC 7"]


def test_emails_say_whether_they_were_received_or_sent(manager_api, project, user, events):
    mailbox = MailboxConnection.objects.create(project=project, user=user, address="us@buildco.example", connected_at=timezone.now())
    for number, direction in enumerate(["received", "sent"]):
        email = Item.objects.create(project=project, type=Item.Type.EMAIL, title=f"Letter {direction}", occurred_at=timezone.now())
        EmailDetail.objects.create(item=email, mailbox=mailbox, graph_message_id=f"m{number}", direction=direction)
        services.link_item(user, email, events[0])
    services.link_item(user, services.create_manual_item(user, project, "Note", "", date(2026, 12, 2)), events[0])
    entries = timeline(manager_api, project, events[0])
    assert entries["Letter received"]["direction"] == "received"
    assert entries["Letter sent"]["direction"] == "sent"
    assert entries["Note"]["direction"] is None
