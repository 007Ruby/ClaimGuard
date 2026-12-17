import json
from io import StringIO
from pathlib import Path

import pytest
from django.core.management import CommandError, call_command

from core.ai import FakeProvider
from records.test_triage_eval import Scripted

pytestmark = pytest.mark.django_db


def run(**options):
    out = StringIO()
    call_command("eval_triage", stdout=out, skip_checks=False, **options)
    return out.getvalue()


def test_reports_wrong_answers_and_accuracy(monkeypatch, tmp_path):
    monkeypatch.setattr("records.triage._available_provider", lambda: Scripted(wrong={"E10"}))
    output = run(runs=2, json=str(tmp_path / "out.json"))
    assert "E10  WRONG  Minutes of Progress Meeting No. 18" in output
    assert "got:      New event (Something else)" in output
    assert "E10: right in 0 of 2 runs" in output
    assert "Accuracy: 92.9% (26 of 28 fully right)" in output
    saved = json.loads(Path(tmp_path / "out.json").read_text())
    assert len(saved["runs"]) == 2 and saved["summary"]["accuracy"] == 92.9


def test_refuses_without_a_real_ai(monkeypatch):
    monkeypatch.setattr("records.triage._available_provider", lambda: None)
    with pytest.raises(CommandError, match="OPENAI_API_KEY"):
        run()
    monkeypatch.setattr("records.triage._available_provider", lambda: FakeProvider())
    with pytest.raises(CommandError, match="fake"):
        run()


def test_stops_when_the_ai_cant_be_reached(monkeypatch):
    class Down(Scripted):
        def complete(self, instructions, input):
            from core.ai import AIServiceError
            raise AIServiceError("timeout")

    monkeypatch.setattr("records.triage._available_provider", lambda: Down())
    with pytest.raises(CommandError, match="couldn't be reached"):
        run(runs=1)


def test_the_setup_guide_explains_the_evaluation():
    guide = (Path(__file__).resolve().parents[2] / "SETUP.md").read_text()
    assert "eval_triage --runs 3" in guide
