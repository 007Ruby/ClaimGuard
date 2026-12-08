"""Copy new emails from an IMAP mailbox (such as Gmail) into a project's inbox.

Read-only by design: folders are opened read-only and messages are fetched with BODY.PEEK,
so nothing is marked read, moved or deleted. Each email goes through the same intake as
forwarding, so it is stored once, threaded, and sorted the same way.
"""
import imaplib
import re
from dataclasses import dataclass
from datetime import timedelta
from email.utils import getaddresses

from records.email_parsing import UnreadableEmail, parse_email
from records.intake import receive_email

SENT_FALLBACK = "[Gmail]/Sent Mail"
# Allows for a clock that is a little off between the mail server and this one.
CLOCK_GRACE = timedelta(minutes=10)
LIST_LINE = re.compile(rb'^\((?P<flags>[^)]*)\) (?:"[^"]*"|NIL) (?P<name>.+)$')


class MailSyncError(Exception):
    """A problem the person has to fix, such as a wrong password."""


@dataclass
class Result:
    folder: str
    uid: int
    outcome: str  # added, duplicate, skipped or unreadable
    subject: str = ""


def connect(host, username, password):
    """Sign in over TLS. Gmail refuses a normal password here, so explain the app password."""
    try:
        client = imaplib.IMAP4_SSL(host)
    except OSError as error:
        raise MailSyncError(f"Couldn't reach {host}: {error}") from error
    try:
        client.login(username, password)
    except imaplib.IMAP4.error as error:
        raise MailSyncError(
            f"{host} refused the sign-in for {username}. For Gmail, turn on 2-Step Verification and use "
            "an app password (myaccount.google.com/apppasswords), not your normal password."
        ) from error
    return client


def _unquote(name):
    name = name.decode()
    if name.startswith('"') and name.endswith('"'):
        return name[1:-1].replace('\\"', '"').replace("\\\\", "\\")
    return name


def _quote(name):
    """Folder names like [Gmail]/Sent Mail contain spaces, so IMAP needs them quoted."""
    return '"' + name.replace("\\", "\\\\").replace('"', '\\"') + '"'


def sent_folder(client):
    """The folder the server flags as \\Sent, whatever its name in the person's language."""
    _, lines = client.list()
    for line in lines or []:
        match = LIST_LINE.match(line) if isinstance(line, bytes) else None
        if match and b"\\Sent" in match.group("flags"):
            return _unquote(match.group("name"))
    return SENT_FALLBACK


def _new_uids(client, state, since):
    """UIDs after the last one seen. The first visit, or a reset folder, starts from the connection date."""
    if state is None:
        _, data = client.uid("SEARCH", None, "SINCE", since.strftime("%d-%b-%Y"))
        last = 0
    else:
        last = state["last_uid"]
        _, data = client.uid("SEARCH", None, "UID", f"{last + 1}:*")
    # "last+1:*" always returns the newest message, even an old one, so filter again.
    return sorted(uid for uid in (int(u) for u in (data[0] or b"").split()) if uid > last)


def _raw(client, uid):
    _, data = client.uid("FETCH", str(uid), "(BODY.PEEK[])")
    for part in data or []:
        if isinstance(part, tuple):
            return part[1]
    return None


def _wanted(parsed, mailbox, only_addresses):
    """Skip emails from before the connection, and any not involving the chosen addresses."""
    if parsed.sent_at < mailbox.connected_at - CLOCK_GRACE:
        return False
    if not only_addresses:
        return True
    people = {parsed.sender_address} | {a.lower() for _, a in getaddresses(parsed.to + parsed.cc)}
    return bool(people & set(only_addresses))


def _sync_folder(client, mailbox, folder, only_addresses):
    status, _ = client.select(_quote(folder), readonly=True)
    if status != "OK":
        return []
    _, data = client.response("UIDVALIDITY")
    uidvalidity = int(data[0]) if data and data[0] else 0
    state = mailbox.sync_state.get(folder)
    if state and state.get("uidvalidity") != uidvalidity:
        state = None  # The server renumbered the folder. Duplicates are ignored by Message-ID.
    results = []
    for uid in _new_uids(client, state, mailbox.connected_at):
        results.append(_import(client, mailbox, folder, uid, only_addresses))
        # Saved after every message, so a stop halfway resumes where it left off.
        mailbox.sync_state[folder] = {"uidvalidity": uidvalidity, "last_uid": uid}
        mailbox.save(update_fields=["sync_state"])
    return results


def _import(client, mailbox, folder, uid, only_addresses):
    raw = _raw(client, uid)
    try:
        parsed = parse_email(raw)
    except UnreadableEmail:
        return Result(folder, uid, "unreadable")
    if not _wanted(parsed, mailbox, only_addresses):
        return Result(folder, uid, "skipped", parsed.subject)
    _, created = receive_email(mailbox, raw)
    return Result(folder, uid, "added" if created else "duplicate", parsed.subject)


def sync_mailbox(client, mailbox, only_addresses=()):
    """Import new emails from the inbox, then the sent folder. Returns what happened to each."""
    results = []
    for folder in ["INBOX", sent_folder(client)]:
        results += _sync_folder(client, mailbox, folder, only_addresses)
    return results
