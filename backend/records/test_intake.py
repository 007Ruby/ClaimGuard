import pytest
from django.utils import timezone

from audit.models import AuditLog
from projects.models import MailboxConnection
from records.intake import receive_email
from records.models import EmailDetail, Item


@pytest.fixture
def mailbox(project, user):
    return MailboxConnection.objects.create(
        project=project, user=user, address="commercial@buildco.example", connected_at=timezone.now()
    )


def email(message_id, sender="o.haddad@engineer.example", reply_to=""):
    headers = f"From: Omar <{sender}>\nTo: commercial@buildco.example\nSubject: Note {message_id}\nMessage-ID: <{message_id}>\n"
    if reply_to:
        headers += f"In-Reply-To: <{reply_to}>\n"
    return (headers + "\nBody text").encode()


def test_an_email_becomes_an_inbox_item(mailbox, project):
    item, created = receive_email(mailbox, email("m1@x"))
    assert created and item.project == project and item.type == Item.Type.EMAIL
    assert item.title == "Note m1@x" and item.body == "Body text"
    detail = item.email
    assert detail.direction == "received" and detail.from_to_cc["from"] == "Omar <o.haddad@engineer.example>"


def test_the_same_email_is_stored_once(mailbox):
    first, _ = receive_email(mailbox, email("m1@x"))
    again, created = receive_email(mailbox, email("m1@x"))
    assert again == first and not created
    assert Item.objects.count() == 1


def test_emails_from_the_project_address_are_sent(mailbox):
    item, _ = receive_email(mailbox, email("m1@x", sender="Commercial@BuildCo.example"))
    assert item.email.direction == EmailDetail.Direction.SENT


def test_a_reply_points_to_the_email_it_answers(mailbox):
    parent, _ = receive_email(mailbox, email("m1@x"))
    reply, _ = receive_email(mailbox, email("m2@x", reply_to="m1@x"))
    assert reply.responds_to == parent


def test_a_reply_never_points_into_another_project(mailbox, other_project):
    other_box = MailboxConnection.objects.create(project=other_project, user=other_project.owner, connected_at=timezone.now())
    receive_email(other_box, email("m1@x"))
    reply, _ = receive_email(mailbox, email("m2@x", reply_to="m1@x"))
    assert reply.responds_to is None


def test_receiving_is_audited_without_a_user(mailbox, project):
    item, _ = receive_email(mailbox, email("m1@x"))
    entry = AuditLog.objects.get(action="email.received")
    assert entry.actor_user is None and entry.company == project.company and entry.entity_id == str(item.pk)
