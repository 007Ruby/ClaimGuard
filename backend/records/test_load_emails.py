from io import StringIO

import pytest
from django.core.management import CommandError, call_command

from records.models import Item


@pytest.fixture
def folder(tmp_path):
    (tmp_path / "01.eml").write_bytes(b"From: a@b.example\nSubject: First\nMessage-ID: <1@x>\n\nOne")
    (tmp_path / "02.eml").write_bytes(b"From: a@b.example\nSubject: Second\nMessage-ID: <2@x>\n\nTwo")
    (tmp_path / "notes.txt").write_text("ignored")
    return tmp_path


def run(*args):
    out = StringIO()
    call_command("load_emails", *args, stdout=out)
    return out.getvalue()


def test_refuses_without_debug(settings, folder, project):
    settings.DEBUG = False
    with pytest.raises(CommandError, match="DJANGO_DEBUG"):
        run(str(folder), "--project", str(project.pk))


def test_loads_each_eml_file_once(settings, folder, project):
    settings.DEBUG = True
    assert run(str(folder), "--project", str(project.pk)) == (
        "01.eml: added, suggested new event: First\n02.eml: added, suggested new event: Second\n"
    )
    assert run(str(folder), "--project", str(project.pk)) == "01.eml: already loaded\n02.eml: already loaded\n"
    assert list(Item.objects.filter(project=project).order_by("title").values_list("title", flat=True)) == ["First", "Second"]


def test_explains_missing_folders_and_projects(settings, tmp_path, folder, db):
    settings.DEBUG = True
    with pytest.raises(CommandError, match="No .eml files"):
        run(str(tmp_path / "empty"), "--demo")
    with pytest.raises(CommandError, match="seed_demo"):
        run(str(folder), "--demo")
