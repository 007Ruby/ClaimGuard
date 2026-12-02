"""Answer one chat message: build context, ask the AI, then save the answer, its citations and any draft."""
import re

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from assistant.context import ContextBuilder
from assistant.models import ChatContext, ChatMessage, ChatThread, Citation
from assistant.prompts import build_instructions
from assistant.skills import get_skill
from audit.services import record_audit
from records import services as record_services
from records.models import DocumentVersion, Event, Item

CITATION = re.compile(r"\[([CEIN]\d+)\]")
HISTORY_MESSAGES = 6


def ask(user, project, provider, message, thread=None, skill_key=None, event_ids=()):
    skill = get_skill(skill_key)
    if skill_key and skill is None:
        raise ValidationError({"skill": "This skill doesn't exist."})
    events = list(Event.objects.filter(project=project, pk__in=list(event_ids)))
    if len(events) != len(set(event_ids)):
        raise ValidationError({"event_ids": "One or more events don't exist in this project."})
    if skill and skill.needs_event and len(events) != 1:
        raise ValidationError({"event_ids": f"Attach one event to use {skill.label}."})

    # Slow AI calls happen outside the transaction, so the database isn't held open.
    history = _history(thread)
    context = ContextBuilder(project, user, provider).build(message, [event.pk for event in events])
    conversation = "\n".join(f"{m.get_role_display()}: {m.content}" for m in history)
    prompt = f"{context.text}\n\n<conversation>\n{conversation}\n</conversation>\n\nQuestion: {message}"
    answer = provider.complete(build_instructions(skill, context.preferences), prompt)
    return _save(user, project, thread, message, answer, context, events, skill)


def _history(thread):
    if thread is None:
        return []
    return list(reversed(thread.messages.order_by("-created_at")[:HISTORY_MESSAGES]))


@transaction.atomic
def _save(user, project, thread, message, answer, context, events, skill):
    if thread is None:
        thread = ChatThread.objects.create(project=project, user=user, title=message[:120])
    else:
        thread.save()  # Moves the thread to the top of the list.
    ChatMessage.objects.create(thread=thread, role=ChatMessage.Role.USER, content=message)
    for event in events:
        ChatContext.objects.create(thread=thread, event=event)
    reply = ChatMessage.objects.create(thread=thread, role=ChatMessage.Role.ASSISTANT, content=answer)
    for key in dict.fromkeys(CITATION.findall(answer)):
        source = context.sources.get(key)
        if source is None:
            continue  # The model cited a key it wasn't given. It's shown as plain text.
        Citation.objects.create(
            company=project.company, chat_message=reply, key=key, label=source.label[:500], excerpt=source.excerpt,
            chunk_id=source.chunk_id if source.kind == "clause" else None,
            event_id=source.event_id if source.kind == "event" else None,
            item_id=source.item_id if source.kind == "item" else None,
            note_id=source.note_id if source.kind == "note" else None,
        )
    draft = _save_draft(user, events, skill, answer) if skill and len(events) == 1 else None
    return thread, reply, draft


def _save_draft(user, events, skill, answer):
    """Save a skill's output to its event as a draft. Nothing is ever sent."""
    event = events[0]
    item = Item.objects.create(
        project=event.project, type=Item.Type.DOCUMENT, title=f"{skill.label} (draft)", body=answer,
        occurred_at=timezone.now(), created_by=user,
    )
    DocumentVersion.objects.create(item=item, kind=skill.document_kind, body=answer)
    record_services.link_item(user, item, event)
    record_audit(user, "draft.created", item, skill=skill.key)
    return item
