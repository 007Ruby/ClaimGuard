"""Measure how well the AI sorts the practice emails, against the answers in core/practice_emails.py.

Each run loads the practice project inside a database transaction, receives every email through the real intake,
scores the suggestion, files the email as the expected answer says (as a person correcting it would, so later
emails see the right events), then rolls everything back. Nothing is kept, and no other project is touched.
"""
import uuid
from dataclasses import asdict, dataclass
from email.message import EmailMessage
from email.utils import format_datetime

from django.db import transaction
from django.utils import timezone

from accounts.models import Company, User
from core import practice_data, practice_emails
from core.scenario import Scenario, load_contract
from projects.models import MailboxConnection
from projects.services import create_project
from records import services
from records.intake import receive_email
from records.models import AISuggestion
from records.triage import PLACEMENT

ADDRESS = "contracts@eval.example"
# The fallback's reasons say the AI wasn't available. A run full of those measures nothing.
UNAVAILABLE = "AI wasn't available"


class _Rollback(Exception):
    """Raised at the end of a run, so the transaction undoes everything."""


@dataclass
class Outcome:
    key: str
    subject: str
    expected: str
    got: str
    correct: bool
    reason: str
    ai_available: bool = True

    def as_dict(self):
        return asdict(self)


def _raw(spec):
    message = EmailMessage()
    message["From"] = "Practice sender <sender@uni.example>"
    message["To"] = ADDRESS
    message["Subject"] = spec["subject"]
    message["Message-ID"] = f"<eval-{spec['key']}-{uuid.uuid4().hex}@eval.example>"
    message["Date"] = format_datetime(timezone.now())
    message.set_content(spec["body"])
    return message.as_bytes()


def _setup():
    """A throwaway company, user and practice project. The rollback removes them."""
    tag = uuid.uuid4().hex[:12]
    company = Company.objects.create(name="Triage evaluation (temporary)")
    user = User.objects.create_user(f"eval-{tag}", company)
    project = create_project(user, **practice_data.PROJECT)
    mailbox = MailboxConnection.objects.create(project=project, user=user, address=ADDRESS, connected_at=timezone.now())
    load_contract(user, project, practice_data.PART_PRIORITY)
    scenario = Scenario(practice_data, user, project, mailbox, timezone.now().date(), id_prefix=f"eval-{tag}")
    scenario.load()
    return user, project, mailbox, scenario.events


def _expected_label(expect, events):
    if expect["type"] == "not_relevant":
        return "Not relevant"
    if expect["type"] == "new":
        return f"New event ({expect['title']})"
    return " or ".join(events[key].title for key in expect["events"])


def _got_label(suggestion):
    if suggestion is None:
        return "No suggestion"
    if suggestion.type == AISuggestion.Type.NOT_RELEVANT:
        return "Not relevant"
    if suggestion.type == AISuggestion.Type.NEW_EVENT:
        return f"New event ({suggestion.payload.get('title', '')})"
    return suggestion.event.title


def _is_correct(expect, suggestion, events):
    if suggestion is None:
        return False
    if expect["type"] == "not_relevant":
        return suggestion.type == AISuggestion.Type.NOT_RELEVANT
    if expect["type"] == "new":
        return suggestion.type == AISuggestion.Type.NEW_EVENT
    allowed = {events[key].pk for key in expect["events"]}
    return suggestion.type == AISuggestion.Type.EXISTING_EVENT and suggestion.event_id in allowed


def _file_as_expected(user, project, item, expect, events):
    """Do what a person would after correcting the AI, so the next email sees the right events."""
    if expect["type"] == "not_relevant":
        services.mark_not_relevant(user, item)
        return
    if expect["type"] == "new":
        events[expect["as"]] = services.create_event(user, project, title=expect["title"])
        services.link_item(user, item, events[expect["as"]])
        return
    services.link_item(user, item, events[expect["events"][0]])


def run_once(emails=None):
    """Sort every practice email once. Returns one Outcome per email."""
    outcomes = []
    try:
        with transaction.atomic():
            user, project, mailbox, events = _setup()
            for spec in emails or practice_emails.EMAILS:
                item, _ = receive_email(mailbox, _raw(spec))
                suggestion = AISuggestion.objects.filter(item=item, type__in=PLACEMENT).order_by("-created_at").first()
                outcomes.append(Outcome(
                    key=spec["key"], subject=spec["subject"],
                    expected=_expected_label(spec["expect"], events), got=_got_label(suggestion),
                    correct=_is_correct(spec["expect"], suggestion, events),
                    reason=suggestion.reason if suggestion else "",
                    ai_available=not (suggestion and UNAVAILABLE in suggestion.reason),
                ))
                _file_as_expected(user, project, item, spec["expect"], events)
            raise _Rollback
    except _Rollback:
        pass
    return outcomes


def summarise(runs):
    """Per email, how many runs got it right, and the overall accuracy."""
    keys = [outcome.key for outcome in runs[0]] if runs else []
    per_email = {key: sum(outcome.correct for run in runs for outcome in run if outcome.key == key) for key in keys}
    total = sum(per_email.values())
    possible = len(keys) * len(runs)
    return {"per_email": per_email, "correct": total, "possible": possible,
            "accuracy": round(100 * total / possible, 1) if possible else 0.0}
