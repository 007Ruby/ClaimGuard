"""All changes to records. Views call these, so every change gets an audit entry."""
from datetime import datetime, time, timezone as dt_timezone

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from audit.services import record_audit
from records.models import Deadline, Event, Item, ItemEventLink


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
def create_event(actor, project, **fields):
    event = Event.objects.create(project=project, **fields)
    record_audit(actor, "event.created", event)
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
    record_audit(actor, "item.marked_not_relevant", item, previous_event=str(previous.event_id) if previous else None)
    return item


@transaction.atomic
def add_deadline(actor, event, **fields):
    deadline = Deadline.objects.create(event=event, confirmed_by=actor, **fields)
    record_audit(actor, "deadline.confirmed", deadline, due_date=str(deadline.due_date))
    return deadline


@transaction.atomic
def update_deadline(actor, deadline, **fields):
    status = fields.get("status", deadline.status)
    reason = fields.get("status_reason", deadline.status_reason)
    if status == Deadline.Status.NOT_APPLICABLE and not reason.strip():
        raise ValidationError({"status_reason": "Give a reason when a deadline doesn't apply."})
    changes = _apply(deadline, fields)
    deadline.save()  # Recalculates the due date.
    record_audit(actor, "deadline.updated", deadline, **changes)
    return deadline
