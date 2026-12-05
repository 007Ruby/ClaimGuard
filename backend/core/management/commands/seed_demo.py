from datetime import datetime, time, timedelta, timezone as dt_timezone
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import Company, User
from assistant.services import create_note
from contracts.models import ContractPart
from contracts.search import current_chunks
from contracts.services import ingest_contract
from core import demo_data as demo
from projects.models import MailboxConnection
from projects.services import create_project
from records import services
from records.models import AISuggestion, EmailDetail, Item
from records.quotes import quote_in

CONTRACT = Path(__file__).resolve().parents[3] / "contracts" / "fixtures" / "sama_buildco_contract.pdf"


class Command(BaseCommand):
    help = "Create a demo account and project with events, emails and the sample contract."

    def add_arguments(self, parser):
        parser.add_argument("--allow-without-debug", action="store_true", help="Run even when DJANGO_DEBUG is off.")

    def handle(self, allow_without_debug=False, **options):
        # A known password must never be created on a real server by accident.
        if not settings.DEBUG and not allow_without_debug:
            raise CommandError("seed_demo only runs with DJANGO_DEBUG=true.")
        if User.objects.filter(username=demo.USERNAME).exists():
            self.stdout.write(f"The demo account already exists. Sign in as {demo.USERNAME}.")
            return
        self.seed(timezone.now().date())
        self.stdout.write(f"Created the demo project. Sign in as {demo.USERNAME} with password {demo.PASSWORD}.")

    @transaction.atomic
    def seed(self, today):
        def day(days_ago):
            return today - timedelta(days=days_ago)

        company = Company.objects.create(name=demo.COMPANY)
        user = User.objects.create_user(
            demo.USERNAME, company, password=demo.PASSWORD, role=User.Role.ADMIN, display_name="Demo contracts manager"
        )
        project = create_project(user, **demo.PROJECT)
        mailbox = MailboxConnection.objects.create(
            project=project, user=user, status=MailboxConnection.Status.DISCONNECTED, connected_at=timezone.now(),
            address=demo.MAILBOX_ADDRESS,
        )

        ingest_contract(user, project, CONTRACT.read_bytes(), "SAMA / BuildCo Contract Agreement", file_path=CONTRACT.name)
        for rank, name in enumerate(demo.PART_PRIORITY, start=1):
            ContractPart.objects.filter(project=project, name=name).update(precedence_rank=rank, rank_confirmed_by=user)

        events = {}
        for spec in demo.EVENTS:
            events[spec["key"]] = services.create_event(
                user, project, title=spec["title"], description=spec["description"], occurred_on=day(spec["days_ago"])
            )

        items = {}
        for spec in demo.EMAILS:
            item = Item.objects.create(
                project=project, type=Item.Type.EMAIL, title=spec["subject"], body=spec["body"],
                occurred_at=datetime.combine(day(spec["days_ago"]), time(9), tzinfo=dt_timezone.utc),
                responds_to=items.get(spec.get("responds_to")),
            )
            items[spec["key"]] = item
            EmailDetail.objects.create(
                item=item, mailbox=mailbox, graph_message_id=f"demo-{spec['key']}", direction=spec["direction"],
                # Test emails reply to these IDs, so they join the right thread.
                internet_message_id=f"demo-{spec['key']}@buildco.example",
                from_to_cc={"from": spec["from"], "to": spec["to"]},
            )
            if spec.get("event"):
                services.link_item(user, item, events[spec["event"]])
            elif spec.get("not_relevant"):
                services.mark_not_relevant(user, item)

        for spec in demo.ACTIONS:
            items[spec["title"]] = services.record_action(
                user, events[spec["event"]], spec["title"], spec["body"], day(spec["days_ago"])
            )

        for spec in demo.DEADLINES:
            chunk = self.clause(project, *spec["clause"], spec["quote"])
            if spec.get("from_ai"):
                suggestion = self.suggest(project, events[spec["event"]], items[spec["start"]], chunk, spec)
                deadline = services.confirm_due_date(user, suggestion, start_date=day(spec["start_days_ago"]))
            else:
                deadline = services.add_deadline(
                    user, events[spec["event"]], action=spec["action"],
                    start_date=day(spec["start_days_ago"]), period_days=spec["period_days"],
                    source_item=items[spec["start"]], source_chunk=chunk,
                    source_label=f"{chunk.part.name}, {chunk.heading}", source_quote=spec["quote"],
                )
            if spec["status"] != "open":
                services.update_deadline(user, deadline, status=spec["status"])

        for spec in demo.SUGGESTED_DUE_DATES:
            chunk = self.clause(project, *spec["clause"], spec["quote"])
            self.suggest(project, events[spec["event"]], items[spec["start"]], chunk, spec)

        for spec in demo.NOTES:
            create_note(user, project, spec["note_type"], spec["text"])

    def clause(self, project, part_name, ref, quote):
        """Find a clause, and refuse to seed a quote that isn't really in it."""
        chunk = current_chunks(project).filter(part__name=part_name, clause_refs__contains=[ref]).first()
        if chunk is None or not quote_in(chunk.text, quote):
            raise CommandError(f"The demo quote for {ref} isn't in {part_name}.")
        return chunk

    def suggest(self, project, event, item, chunk, spec):
        return AISuggestion.objects.create(
            project=project, event=event, item=item, type=AISuggestion.Type.DUE_DATE, reason=spec["reason"],
            payload={
                "action": spec["action"], "start_date": item.occurred_at.date().isoformat(), "period_days": spec["period_days"],
                "day_basis": "calendar", "chunk_id": str(chunk.pk), "clause_label": f"{chunk.part.name}, {chunk.heading}",
                "quote": spec["quote"],
            },
        )
