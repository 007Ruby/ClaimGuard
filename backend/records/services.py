"""All changes to records. Views call these, so every change gets an audit entry."""
from datetime import date, datetime, time, timezone as dt_timezone

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from audit.services import record_audit
from records.models import AISuggestion, Deadline, Event, Item, ItemEventLink

PLACEMENT = [AISuggestion.Type.EXISTING_EVENT, AISuggestion.Type.NEW_EVENT, AISuggestion.Type.NOT_RELEVANT]


def _decide(actor, suggestions, accepted):
    """Record whether the person agreed with each suggestion. This is how the AI's accuracy can be measured later."""
    for suggestion in suggestions:
        suggestion.status = AISuggestion.Status.ACCEPTED if accepted(suggestion) else AISuggestion.Status.REJECTED
        suggestion.decided_by, suggestion.decided_at = actor, timezone.now()
        suggestion.save()


def _open_placements(item):
    return AISuggestion.objects.filter(item=item, type__in=PLACEMENT, status=AISuggestion.Status.PENDING)


def _auto_not_relevant(item):
    return AISuggestion.objects.filter(
        item=item, type=AISuggestion.Type.NOT_RELEVANT, status=AISuggestion.Status.ACCEPTED, decided_by=None
    )


def _noon_utc(day):
    # Records are date-only for now, and noon keeps the date stable in storage.
    return datetime.combine(day, time(12), tzinfo=dt_timezone.utc)


def _apply(entity, fields):
    """Set fields on a record and return what changed, for the audit entry."""
    changes = {}
    for key, value in fields.items():
        before = getattr(entity, key)
        if before != value:
            changes[key] = {"from": str(before), "to": str(value)}
        setattr(entity, key, value)
    return changes


@transaction.atomic
def create_event(actor, project, from_suggestion=None, **fields):
    event = Event.objects.create(project=project, **fields)
    if from_suggestion is not None:
        # Remember which event the suggestion became, so filing the email under it counts as agreeing.
        from_suggestion.event = event
        from_suggestion.save(update_fields=["event"])
    record_audit(actor, "event.created", event, from_suggestion=str(from_suggestion.pk) if from_suggestion else None)
    return event


@transaction.atomic
def update_event(actor, event, **fields):
    changes = _apply(event, fields)
    event.save()
    record_audit(actor, "event.updated", event, **changes)
    return event


@transaction.atomic
def create_manual_item(actor, project, title, body, occurred_on):
    item = Item.objects.create(
        project=project, type=Item.Type.MANUAL, title=title, body=body,
        occurred_at=_noon_utc(occurred_on), created_by=actor,
    )
    record_audit(actor, "item.created", item)
    return item


@transaction.atomic
def record_action(actor, event, title, body, occurred_on):
    """Record something that really happened, such as a notice being sent."""
    item = Item.objects.create(
        project=event.project, type=Item.Type.ACTION, title=title, body=body,
        occurred_at=_noon_utc(occurred_on), created_by=actor,
    )
    ItemEventLink.objects.create(item=item, event=event, linked_by=actor)
    record_audit(actor, "action.recorded", item, event=str(event.pk))
    return item


def _end_active_link(item):
    link = item.event_links.filter(unlinked_at__isnull=True).first()
    if link:
        link.unlinked_at = timezone.now()
        link.save()  # Kept as history, rather than deleted.
    return link


@transaction.atomic
def link_item(actor, item, event):
    previous = _end_active_link(item)
    ItemEventLink.objects.create(item=item, event=event, linked_by=actor)
    item.not_relevant = False
    item.save()
    _decide(actor, _open_placements(item), lambda suggestion: suggestion.event_id == event.pk)
    _decide(actor, _auto_not_relevant(item), lambda suggestion: False)
    record_audit(
        actor, "item.linked", item,
        previous_event=str(previous.event_id) if previous else None, event=str(event.pk),
    )
    return item


@transaction.atomic
def unlink_item(actor, item):
    previous = _end_active_link(item)
    record_audit(actor, "item.unlinked", item, previous_event=str(previous.event_id) if previous else None)
    return item


@transaction.atomic
def mark_not_relevant(actor, item):
    previous = _end_active_link(item)
    item.not_relevant = True
    item.save()
    _decide(actor, _open_placements(item), lambda suggestion: suggestion.type == AISuggestion.Type.NOT_RELEVANT)
    record_audit(actor, "item.marked_not_relevant", item, previous_event=str(previous.event_id) if previous else None)
    return item


@transaction.atomic
def mark_relevant(actor, item):
    """Move an item back to Action required. If the AI filed it as not relevant, that counts as a wrong call."""
    item.not_relevant = False
    item.save()
    _decide(actor, _auto_not_relevant(item), lambda suggestion: False)
    record_audit(actor, "item.marked_relevant", item)
    return item


@transaction.atomic
def add_deadline(actor, event, **fields):
    deadline = Deadline.objects.create(event=event, confirmed_by=actor, **fields)
    record_audit(actor, "deadline.confirmed", deadline, due_date=str(deadline.due_date))
    return deadline


@transaction.atomic
def confirm_due_date(actor, suggestion, **changes):
    """Turn an AI-suggested due date into a confirmed one. The person may change the details first."""
    from contracts.models import ContractChunk

    payload = suggestion.payload
    deadline = add_deadline(
        actor, suggestion.event,
        action=changes.get("action", payload["action"]),
        start_date=changes.get("start_date", date.fromisoformat(payload["start_date"])),
        period_days=changes.get("period_days", payload["period_days"]),
        day_basis=changes.get("day_basis", payload["day_basis"]),
        source_item=suggestion.item,
        source_chunk=ContractChunk.objects.filter(pk=payload.get("chunk_id")).first(),
        source_label=payload.get("clause_label", ""),
        source_quote=payload.get("quote", ""),
        suggestion=suggestion,
    )
    _decide(actor, [suggestion], lambda _: True)
    record_audit(actor, "due_date.suggestion_confirmed", suggestion, deadline=str(deadline.pk), changed=sorted(changes))
    return deadline


@transaction.atomic
def dismiss_due_date(actor, suggestion, reason=""):
    """Reject a suggested due date. It isn't suggested again for the same record and clause."""
    suggestion.payload = {**suggestion.payload, "dismissed_reason": reason}
    _decide(actor, [suggestion], lambda _: False)
    record_audit(actor, "due_date.suggestion_dismissed", suggestion, reason=reason)
    return suggestion


@transaction.atomic
def update_deadline(actor, deadline, **fields):
    status = fields.get("status", deadline.status)
    reason = fields.get("status_reason", deadline.status_reason)
    if status == Deadline.Status.NOT_APPLICABLE and not reason.strip():
        raise ValidationError({"status_reason": "Give a reason when a deadline doesn't apply."})
    if status == Deadline.Status.OPEN:
        fields["status_reason"] = ""  # Reopened, so the old reason no longer applies. The history keeps it.
    if "due_date_override" in fields and fields["due_date_override"] is None:
        fields["override_reason"] = ""  # Back to the calculated date.
    changes = _apply(deadline, fields)
    deadline.save()  # Recalculates the due date.
    record_audit(actor, "deadline.updated", deadline, **changes)
    return deadline
