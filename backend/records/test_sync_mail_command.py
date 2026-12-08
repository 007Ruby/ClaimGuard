import imaplib
from datetime import timedelta
from io import StringIO
from pathlib import Path

import pytest
from django.core.management import CommandError, call_command
from django.utils import timezone

from projects.models import MailboxConnection
from records.fake_imap import FakeImap
from records.models import EmailDetail
from records.test_mail_sync import email


@pytest.fixture
def gmail(settings):
    settings.IMAP_USERNAME = "Ruby@Gmail.example"
    settings.IMAP_PASSWORD = "app-password"
    settings.IMAP_ONLY_ADDRESSES = []


@pytest.fixture
def imap(monkeypatch):
    server = FakeImap()

    def fake_ssl(host):
        assert host == "imap.gmail.com"
        return server

    monkeypatch.setattr(imaplib, "IMAP4_SSL", fake_ssl)
    return server


@pytest.fixture
def mailbox(project, user):
    return MailboxConnection.objects.create(
        project=project, user=user, address="ruby@gmail.example", connected_at=timezone.now() - timedelta(hours=1)
    )


def run(**options):
    out = StringIO()
    call_command("sync_mail", once=True, stdout=out, **options)
    return out.getvalue()


def test_imports_into_the_project_with_the_same_address(gmail, imap, mailbox):
    imap.add("INBOX", 1, email(1))
    output = run()
    assert "Reading Ruby@Gmail.example into: Marina Heights" in output and "INBOX: added: Email 1" in output
    assert EmailDetail.objects.filter(mailbox=mailbox).count() == 1
    assert "added" not in run()


def test_explains_missing_settings(settings, db):
    settings.IMAP_USERNAME = ""
    with pytest.raises(CommandError, match="Set IMAP_USERNAME and IMAP_PASSWORD"):
        run()


def test_explains_an_address_no_project_uses(gmail, imap, db):
    with pytest.raises(CommandError, match="No project uses Ruby@Gmail.example"):
        run()


def test_explains_a_refused_sign_in(gmail, imap, mailbox, settings):
    settings.IMAP_PASSWORD = "my-normal-password"
    with pytest.raises(CommandError, match="app password"):
        run()


def test_a_dropped_connection_is_reported_not_fatal(gmail, imap, mailbox, monkeypatch):
    def drop(*args, **kwargs):
        raise imaplib.IMAP4.abort("socket closed")

    monkeypatch.setattr(imap, "select", drop)
    err = StringIO()
    call_command("sync_mail", once=True, stdout=StringIO(), stderr=err)
    assert "Lost the connection" in err.getvalue()


def test_the_setup_guide_explains_the_gmail_app_password():
    guide = (Path(__file__).resolve().parents[2] / "SETUP.md").read_text()
    assert "apppasswords" in guide and "manage.py sync_mail" in guide and "IMAP_ONLY_ADDRESSES" in guide


def test_runs_with_djangos_startup_checks_like_the_terminal(gmail, imap, mailbox):
    # call_command skips Django's checks by default; the terminal doesn't.
    imap.add("INBOX", 1, email(1))
    out = StringIO()
    call_command("sync_mail", once=True, skip_checks=False, stdout=out)
    assert "INBOX: added: Email 1" in out.getvalue()
