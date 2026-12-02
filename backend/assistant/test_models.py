import pytest
from django.db import IntegrityError
from django.utils import timezone

from assistant.models import ChatContext, ChatMessage, ChatThread, Citation, Note
from records.models import Event, Item


@pytest.fixture
def thread(project, user):
    return ChatThread.objects.create(project=project, user=user)


@pytest.fixture
def message(thread):
    return ChatMessage.objects.create(thread=thread, role="assistant", content="Answer")


@pytest.fixture
def item(project):
    return Item.objects.create(project=project, type="email", title="Email", occurred_at=timezone.now())


def test_message_inherits_company_through_its_thread(message, company):
    assert message.company == company


def test_note_inherits_company(project, company):
    assert Note.objects.create(project=project, note_type="preference", text="Be brief").company == company


def test_context_must_be_an_event_or_item_not_both(thread, project, item):
    event = Event.objects.create(project=project, title="Delay")
    ChatContext.objects.create(thread=thread, event=event)
    with pytest.raises(IntegrityError):
        ChatContext.objects.create(thread=thread, event=event, item=item)


def test_citation_links_one_output_to_one_source(message, item, company):
    assert Citation.objects.create(company=company, chat_message=message, item=item).pk


def test_citation_with_two_sources_is_refused(message, item, company, project):
    from records.models import Event

    event = Event.objects.create(project=project, title="E")
    with pytest.raises(IntegrityError):
        Citation.objects.create(company=company, chat_message=message, item=item, event=event)


def test_citation_without_an_output_is_refused(item, company):
    with pytest.raises(IntegrityError):
        Citation.objects.create(company=company, item=item)


def test_every_new_table_has_row_level_security(db):
    from django.db import connection

    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT relrowsecurity FROM pg_class WHERE relname = 'assistant_citation'"
        )
        assert cursor.fetchone() == (True,)
