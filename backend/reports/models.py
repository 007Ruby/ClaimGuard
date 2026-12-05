from django.conf import settings
from django.db import models

from core.models import ProjectOwnedModel


class AIReport(ProjectOwnedModel):
    """A person's report that the AI got something wrong.

    It's always kept for the person. Only when they tick escalate can Threadline staff read it, and then only its
    snapshot: a frozen copy of what the AI said and what it relied on, because records change afterwards.
    """

    class Kind(models.TextChoices):
        DUE_DATE_NOT_APPLICABLE = "due_date_not_applicable", "AI due date marked not applicable"
        DUE_DATE_DISMISSED = "due_date_dismissed", "Suggested due date dismissed"
        WRONG_SOURCE = "wrong_source", "Due date source marked wrong"
        CHAT_ANSWER = "chat_answer", "Chat answer marked not helpful"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        REVIEWING = "reviewing", "Reviewing"
        FIXED = "fixed", "Fixed"
        WONT_FIX = "wont_fix", "Won't fix"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="ai_reports")
    kind = models.CharField(max_length=30, choices=Kind.choices)
    comment = models.TextField(blank=True)
    escalated = models.BooleanField(default=False)
    snapshot = models.JSONField(default=dict)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    staff_note = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="+")
    reviewed_at = models.DateTimeField(null=True, blank=True)
    # What was reported. Kept as links where the record still exists; the snapshot is the lasting copy.
    deadline = models.ForeignKey("records.Deadline", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    suggestion = models.ForeignKey("records.AISuggestion", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    chat_message = models.ForeignKey("assistant.ChatMessage", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    class Meta:
        indexes = [models.Index(fields=["escalated", "status", "created_at"])]
