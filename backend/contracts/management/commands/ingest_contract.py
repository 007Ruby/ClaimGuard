from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from contracts.services import ingest_contract
from projects.models import Project


class Command(BaseCommand):
    help = "Add a contract PDF to a project. Its project manager is recorded as the person who added it."

    def add_arguments(self, parser):
        parser.add_argument("project_id")
        parser.add_argument("pdf_path")
        parser.add_argument("--title", default="Contract")

    def handle(self, project_id, pdf_path, title, **options):
        project = Project.objects.filter(pk=project_id).first()
        if project is None:
            raise CommandError("No project has this ID.")
        path = Path(pdf_path)
        if not path.is_file():
            raise CommandError(f"{path} isn't a file.")
        version = ingest_contract(project.owner, project, path.read_bytes(), title, file_path=path.name)
        if version.processing_error:
            raise CommandError(version.processing_error)
        self.stdout.write(f"Added {version.chunks.count()} sections from {path.name}.")
