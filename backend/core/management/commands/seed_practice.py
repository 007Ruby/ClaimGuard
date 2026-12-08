"""Development only: add a practice project to your own account, connected to your own email address."""
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from core import practice_data as practice
from core.scenario import Scenario, ScenarioError, load_contract
from projects.models import MailboxConnection, Project
from projects.services import create_project


class Command(BaseCommand):
    help = "Add the practice project to an account, using your email address for sync_mail. Needs DJANGO_DEBUG=true."

    def add_arguments(self, parser):
        parser.add_argument("--username", required=True, help="The account to add the project to.")
        parser.add_argument("--email", help="The project's email address. Defaults to IMAP_USERNAME in backend/.env.")

    def handle(self, username, email=None, **options):
        if not settings.DEBUG:
            raise CommandError("seed_practice only runs with DJANGO_DEBUG=true, so invented records never reach real accounts.")
        email = (email or settings.IMAP_USERNAME).strip().lower()
        if not email:
            raise CommandError("Give --email, or set IMAP_USERNAME in backend/.env.")
        user = User.objects.filter(username__iexact=username).first()
        if user is None:
            raise CommandError(f"No account called {username}. Create one on the sign-in page first.")
        if Project.objects.filter(owner=user, name=practice.PROJECT["name"]).exists():
            self.stdout.write(f"{user.username} already has the practice project.")
            return
        try:
            self.seed(user, email)
        except ScenarioError as error:
            raise CommandError(str(error)) from error
        self.stdout.write(
            f"Added \"{practice.PROJECT['name']}\" to {user.username}, connected to {email}. "
            "Emails sent from now on are imported by sync_mail."
        )

    @transaction.atomic
    def seed(self, user, email):
        project = create_project(user, **practice.PROJECT)
        # Connected now, so sync_mail only imports emails from this moment on.
        mailbox = MailboxConnection.objects.create(project=project, user=user, address=email, connected_at=timezone.now())
        load_contract(user, project, practice.PART_PRIORITY)
        Scenario(practice, user, project, mailbox, timezone.now().date(), id_prefix="practice").load()
