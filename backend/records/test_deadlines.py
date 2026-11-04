from datetime import date

import pytest
from django.utils import timezone

from projects.models import MailboxConnection
from records.dates import calculate_due_date
from records.models import AISuggestion, Deadline, EmailDetail, Event, Item, inbox_tab


def test_calendar_days_count_every_day():
    assert calculate_due_date(date(2026, 3, 2), 28) == date(2026, 3, 30)


def test_calendar_days_cross_a_leap_day():
    assert calculate_due_date(date(2028, 2, 20), 28) == date(2028, 3, 19)


def test_working_days_skip_weekends():
    # Friday 6 March plus one working day is Monday 9 March.
    assert calculate_due_date(date(2026, 3, 6), 1, "working") == date(2026, 3, 9)


def test_no_fixed_period_has_no_due_date():
    assert calculate_due_date(date(2026, 3, 2), None) is None


def test_deadline_recalculates_when_the_start_date_changes(project, user):
    event = Event.objects.create(project=project, title="Delay")
    deadline = Deadline.objects.create(
        event=event, action="Give notice", start_date=date(2026, 3, 2), period_days=28, confirmed_by=user
    )
    assert deadline.due_date == date(2026, 3, 30)
    deadline.start_date = date(2026, 3, 1)
    deadline.save()
    assert deadline.due_date == date(2026, 3, 29)


@pytest.fixture
def email(project, user):
    mailbox = MailboxConnection.objects.create(project=project, user=user, connected_at=timezone.now())
    item = Item.objects.create(project=project, type="email", title="Email", occurred_at=timezone.now())
    return EmailDetail.objects.create(item=item, mailbox=mailbox, graph_message_id="m1", direction="received")


@pytest.mark.parametrize(
    "reply,link,tab",
    [
        ("not_needed", "undecided", "action_required"),
        ("needed", "linked", "action_required"),
        ("needed", "not_relevant", "action_required"),
        ("not_needed", "linked", "filed"),
        ("replied", "linked", "filed"),
        ("done", "not_relevant", "not_relevant"),
    ],
)
def test_inbox_tab_follows_reply_and_link_status(email, reply, link, tab):
    email.reply_state, email.link_state = reply, link
    assert inbox_tab(email) == tab


def test_open_time_bar_keeps_email_in_action_required(email, project):
    email.link_state = "linked"
    suggestion = AISuggestion.objects.create(project=project, item=email.item, type="time_bar")
    assert inbox_tab(email) == "action_required"
    suggestion.status = "rejected"
    suggestion.save()
    assert inbox_tab(email) == "filed"
