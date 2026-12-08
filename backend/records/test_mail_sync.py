from datetime import timedelta

import pytest
from django.utils import timezone

from projects.models import MailboxConnection
from records.fake_imap import FakeImap
from records.mail_sync import SENT_FALLBACK, sent_folder, sync_mailbox
from records.models import EmailDetail

SENT = "[Gmail]/Sent Mail"


def email(number, sender="omar@uni.example", to="ruby@gmail.example", date=None, extra=""):
    date = date or timezone.now()
    return (
        f"From: {sender}\nTo: {to}\nSubject: Email {number}\nMessage-ID: <m{number}@x>\n"
        f"Date: {date.strftime('%a, %d %b %Y %H:%M:%S +0000')}\n{extra}\nBody {number}."
    ).encode()


@pytest.fixture
def mailbox(project, user):
    return MailboxConnection.objects.create(
        project=project, user=user, address="ruby@gmail.example", connected_at=timezone.now() - timedelta(hours=1)
    )


def titles(mailbox):
    return sorted(e.item.title for e in EmailDetail.objects.filter(mailbox=mailbox))


def test_imports_the_inbox_and_the_sent_folder_once(mailbox):
    imap = FakeImap()
    imap.add("INBOX", 1, email(1))
    imap.add(SENT, 7, email(2, sender="ruby@gmail.example", to="omar@uni.example"))
    outcomes = [r.outcome for r in sync_mailbox(imap, mailbox)]
    assert outcomes == ["added", "added"] and titles(mailbox) == ["Email 1", "Email 2"]
    assert EmailDetail.objects.get(item__title="Email 2").direction == EmailDetail.Direction.SENT
    assert sync_mailbox(imap, mailbox) == []
    assert mailbox.sync_state == {"INBOX": {"uidvalidity": 1, "last_uid": 1}, SENT: {"uidvalidity": 1, "last_uid": 7}}


def test_later_runs_only_fetch_new_messages(mailbox):
    imap = FakeImap()
    imap.add("INBOX", 1, email(1))
    sync_mailbox(imap, mailbox)
    imap.add("INBOX", 2, email(2))
    results = sync_mailbox(imap, mailbox)
    assert [(r.uid, r.outcome) for r in results] == [(2, "added")]
    fetched = [c[2] for c in imap.calls if c[:2] == ("uid", "FETCH")]
    assert fetched == ["1", "2"]


def test_never_changes_the_mailbox(mailbox):
    imap = FakeImap()
    imap.add("INBOX", 1, email(1))
    sync_mailbox(imap, mailbox)
    assert all(c[2] is True for c in imap.calls if c[0] == "select")
    assert all(c[3] == "(BODY.PEEK[])" for c in imap.calls if c[:2] == ("uid", "FETCH"))
    assert not [c for c in imap.calls if c[:2] in {("uid", "STORE"), ("uid", "COPY"), ("uid", "MOVE")}]


def test_a_reset_folder_is_read_again_without_duplicates(mailbox):
    imap = FakeImap()
    imap.add("INBOX", 1, email(1))
    sync_mailbox(imap, mailbox)
    imap.uidvalidity["INBOX"] = 2
    results = sync_mailbox(imap, mailbox)
    assert [r.outcome for r in results] == ["duplicate"] and titles(mailbox) == ["Email 1"]


def test_skips_emails_from_before_the_connection(mailbox):
    imap = FakeImap()
    imap.add("INBOX", 1, email(1, date=timezone.now() - timedelta(days=1)))
    imap.add("INBOX", 2, email(2))
    assert [r.outcome for r in sync_mailbox(imap, mailbox)] == ["skipped", "added"]


def test_only_imports_emails_involving_the_chosen_addresses(mailbox):
    imap = FakeImap()
    imap.add("INBOX", 1, email(1, sender="news@shop.example"))
    imap.add("INBOX", 2, email(2, sender="Omar <OMAR@uni.example>"))
    imap.add(SENT, 3, email(3, sender="ruby@gmail.example", to="mum@home.example"))
    imap.add(SENT, 4, email(4, sender="ruby@gmail.example", to="x@y.example", extra="Cc: omar@uni.example"))
    results = sync_mailbox(imap, mailbox, only_addresses=["omar@uni.example"])
    assert [r.outcome for r in results] == ["skipped", "added", "skipped", "added"]


def test_an_unreadable_email_is_passed_over(mailbox):
    imap = FakeImap()
    imap.add("INBOX", 1, b"Subject: no sender\n\nhello")
    imap.add("INBOX", 2, email(2))
    assert [r.outcome for r in sync_mailbox(imap, mailbox)] == ["unreadable", "added"]
    assert mailbox.sync_state["INBOX"]["last_uid"] == 2


def test_a_reply_in_the_sent_folder_joins_its_thread(mailbox):
    imap = FakeImap()
    imap.add("INBOX", 1, email(1))
    imap.add(SENT, 2, email(2, sender="ruby@gmail.example", to="omar@uni.example", extra="In-Reply-To: <m1@x>"))
    sync_mailbox(imap, mailbox)
    reply = EmailDetail.objects.get(item__title="Email 2").item
    assert reply.responds_to.title == "Email 1"


def test_an_empty_folder_keeps_waiting_from_the_connection_date(mailbox):
    imap = FakeImap()
    sync_mailbox(imap, mailbox)
    assert mailbox.sync_state == {}
    imap.add("INBOX", 3, email(3))
    assert [r.outcome for r in sync_mailbox(imap, mailbox)] == ["added"]
    assert ("uid", "SEARCH", None, "SINCE", mailbox.connected_at.strftime("%d-%b-%Y")) in imap.calls


def test_finds_the_sent_folder_by_its_flag():
    assert sent_folder(FakeImap(sent_name="[Gmail]/Gesendet")) == "[Gmail]/Gesendet"

    class NoFlags(FakeImap):
        def list(self):
            return "OK", [b'(\\HasNoChildren) "/" "INBOX"']

    assert sent_folder(NoFlags()) == SENT_FALLBACK
