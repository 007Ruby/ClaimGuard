from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from core.models import CompanyOwnedModel, ProjectOwnedModel


class Event(ProjectOwnedModel):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        CLOSED = "closed", "Closed"

    title = models.CharField(max_length=300)
    description = models.TextField(blank=True)
    occurred_on = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)

    def __str__(self):
        return self.title


class Item(ProjectOwnedModel):
    """One independent record: an email, manual record, real-world action or document."""

    class Type(models.TextChoices):
        EMAIL = "email", "Email"
        MANUAL = "manual", "Manual record"
        ACTION = "action", "Action"
        DOCUMENT = "document", "Document"

    type = models.CharField(max_length=10, choices=Type.choices)
    title = models.CharField(max_length=500)
    occurred_at = models.DateTimeField()  # When it happened, which orders the timeline.
    added_at = models.DateTimeField(default=timezone.now)  # When ClaimGuard recorded it.
    responds_to = models.ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="responses")

    class Meta:
        indexes = [models.Index(fields=["project", "occurred_at"])]


class EmailDetail(CompanyOwnedModel):
    company_parent = "item"

    class Direction(models.TextChoices):
        RECEIVED = "received", "Received"
        SENT = "sent", "Sent"

    class ReplyState(models.TextChoices):
        NOT_NEEDED = "not_needed", "No reply needed"
        NEEDED = "needed", "Reply needed"
        REPLIED = "replied", "Replied"
        DONE = "done", "Marked done"

    class LinkState(models.TextChoices):
        UNDECIDED = "undecided", "No decision"
        LINKED = "linked", "Linked to an event"
        NOT_RELEVANT = "not_relevant", "Not relevant"

    item = models.OneToOneField(Item, on_delete=models.CASCADE, related_name="email")
    mailbox = models.ForeignKey("projects.MailboxConnection", on_delete=models.PROTECT, related_name="emails")
    graph_message_id = models.CharField(max_length=500)
    internet_message_id = models.CharField(max_length=500, blank=True)
    conversation_id = models.CharField(max_length=500, blank=True)
    direction = models.CharField(max_length=10, choices=Direction.choices)
    from_to_cc = models.JSONField(default=dict)
    summary = models.TextField(blank=True)
    reply_state = models.CharField(max_length=12, choices=ReplyState.choices, default=ReplyState.NOT_NEEDED)
    link_state = models.CharField(max_length=14, choices=LinkState.choices, default=LinkState.UNDECIDED)
    body_path = models.CharField(max_length=500, blank=True, help_text="Empty for Not relevant emails.")

    class Meta:
        constraints = [
            # A repeated notification or job can never create a second copy.
            models.UniqueConstraint(fields=["mailbox", "graph_message_id"], name="unique_email_per_mailbox")
        ]


class Attachment(CompanyOwnedModel):
    company_parent = "item"

    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name="attachments")
    filename = models.CharField(max_length=500)
    storage_path = models.CharField(max_length=500)
    sha256 = models.CharField(max_length=64)


class ItemEventLink(CompanyOwnedModel):
    """Link history. An unlinked row is kept, showing where an item used to be."""

    company_parent = "item"

    item = models.ForeignKey(Item, on_delete=models.CASCADE, related_name="event_links")
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="item_links")
    linked_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    linked_at = models.DateTimeField(default=timezone.now)
    unlinked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            # Version 1 allows one active link. Remove this to allow several.
            models.UniqueConstraint(
                fields=["item"], condition=Q(unlinked_at__isnull=True), name="one_active_event_per_item"
            )
        ]

    def save(self, *args, **kwargs):
        if self.item.project_id != self.event.project_id:
            raise ValueError("An item can only link to an event in the same project.")
        super().save(*args, **kwargs)
