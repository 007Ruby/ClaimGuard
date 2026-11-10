from django.db import transaction

from assistant.models import Note
from audit.services import record_audit


@transaction.atomic
def create_note(actor, project, note_type, text):
    # Preferences belong to one person. Contract statements belong to the project.
    owner = actor if note_type == Note.NoteType.PREFERENCE else None
    note = Note.objects.create(project=project, user=owner, note_type=note_type, text=text)
    record_audit(actor, "note.created", note, note_type=note_type)
    return note


@transaction.atomic
def update_note(actor, note, text):
    record_audit(actor, "note.updated", note, text={"from": note.text, "to": text})
    note.text = text
    note.save()
    return note


@transaction.atomic
def delete_note(actor, note):
    record_audit(actor, "note.deleted", note, text=note.text)
    note.delete()
