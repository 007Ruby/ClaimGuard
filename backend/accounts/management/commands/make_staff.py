"""Give an account access to the Review page, or take it away. Run by whoever runs the server."""
from django.core.management.base import BaseCommand, CommandError

from accounts.models import User, normalize_username


class Command(BaseCommand):
    help = "Make a user Threadline staff, so they can open the Review page. Use --remove to undo."

    def add_arguments(self, parser):
        parser.add_argument("username")
        parser.add_argument("--remove", action="store_true", help="Take staff access away.")

    def handle(self, username, remove=False, **options):
        user = User.objects.filter(username=normalize_username(username)).first()
        if user is None:
            raise CommandError(f"No account with the username {username}.")
        user.is_staff = not remove
        user.save(update_fields=["is_staff"])
        self.stdout.write(f"{user.username} {'is no longer' if remove else 'is now'} Threadline staff.")
