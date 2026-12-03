from datetime import datetime, timezone

import pytest

from records.email_parsing import UnreadableEmail, parse_email

PLAIN = b"""From: Omar Haddad <o.haddad@engineer.example>
To: Commercial team <commercial@buildco.example>
Cc: k.rahman@sama.example
Subject: Transmittal T-0457
Date: Tue, 24 Nov 2026 09:12:00 +0400
Message-ID: <t-0457@engineer.example>
In-Reply-To: <rfi-023-reply@engineer.example>
References: <rfi-023@buildco.example> <rfi-023-reply@engineer.example>

Please find the drawings attached.
"""


def test_plain_email_fields_are_read():
    email = parse_email(PLAIN)
    assert email.message_id == "t-0457@engineer.example"
    assert email.subject == "Transmittal T-0457"
    assert email.sender == "Omar Haddad <o.haddad@engineer.example>"
    assert email.sender_address == "o.haddad@engineer.example"
    assert email.to == ["Commercial team <commercial@buildco.example>"]
    assert email.cc == ["k.rahman@sama.example"]
    assert email.sent_at == datetime(2026, 11, 24, 5, 12, tzinfo=timezone.utc)
    assert email.body == "Please find the drawings attached."


def test_reply_ids_put_the_direct_parent_first():
    assert parse_email(PLAIN).replies_to == ["rfi-023-reply@engineer.example", "rfi-023@buildco.example"]


def test_html_only_email_becomes_text_without_scripts():
    raw = b"""From: a@b.example
Subject: Hi
Content-Type: text/html; charset=utf-8

<html><head><style>p{}</style></head><body><p>First line</p><script>alert(1)</script><p>Second line</p></body></html>
"""
    body = parse_email(raw).body
    assert "First line" in body and "Second line" in body
    assert "alert" not in body and "<p>" not in body


def test_attachment_names_are_listed_and_plain_text_is_preferred():
    raw = b"""From: a@b.example
Subject: With attachment
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="X"

--X
Content-Type: multipart/alternative; boundary="Y"

--Y
Content-Type: text/plain

Plain words
--Y
Content-Type: text/html

<p>HTML words</p>
--Y--
--X
Content-Type: application/pdf
Content-Disposition: attachment; filename="IPC-6.pdf"

JVBERi0=
--X--
"""
    email = parse_email(raw)
    assert email.body == "Plain words"
    assert email.attachments == ["IPC-6.pdf"]


def test_missing_message_id_uses_the_content():
    raw = b"From: a@b.example\nSubject: x\n\nbody"
    assert parse_email(raw).message_id == parse_email(raw).message_id
    assert parse_email(raw).message_id.startswith("sha256:")
    assert parse_email(raw + b"!").message_id != parse_email(raw).message_id


def test_bad_date_falls_back_to_now_and_blank_subject_is_named():
    email = parse_email(b"From: a@b.example\nDate: not a date\n\nbody")
    assert abs((datetime.now(timezone.utc) - email.sent_at).total_seconds()) < 60
    assert email.subject == "(no subject)"


@pytest.mark.parametrize("raw", [b"", b"   ", b"Subject: no sender\n\nbody", b"just some text"])
def test_unreadable_emails_are_refused(raw):
    with pytest.raises(UnreadableEmail):
        parse_email(raw)
