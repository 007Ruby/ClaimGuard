from io import StringIO

import pytest
from django.core.management import call_command

from records.test_triage_eval import Scripted
from records.triage_eval import run_once

pytestmark = pytest.mark.django_db


@pytest.fixture
def ai(monkeypatch):
    def use(provider):
        monkeypatch.setattr("records.triage._available_provider", lambda: provider)
        return provider
    return use


def minutes(outcomes):
    return next(o for o in outcomes if o.key == "E10")


def test_the_minutes_need_all_four_events(ai):
    ai(Scripted())
    outcome = minutes(run_once())
    assert outcome.correct and outcome.score == 1.0
    assert outcome.got.count(" + ") == 3 and " + " in outcome.expected


def test_finding_some_events_earns_partial_credit(ai):
    ai(Scripted(limit=2))
    outcome = minutes(run_once())
    assert not outcome.correct and outcome.score == 0.5


def test_a_new_event_for_the_minutes_scores_nothing_and_its_long_title_is_flagged(ai):
    ai(Scripted(limit=0))
    outcome = minutes(run_once())
    assert outcome.score == 0.0 and outcome.title_words == 8 and not outcome.long_title


def test_the_report_shows_partial_answers(ai):
    ai(Scripted(limit=2))
    out = StringIO()
    call_command("eval_triage", runs=1, stdout=out)
    output = out.getvalue()
    assert "E10  PART   Minutes of Progress Meeting No. 18 (50% of the events)" in output
    assert "Accuracy: 96.4% (13 of 14 fully right)" in output
    assert "New event titles over 8 words: 0 of 4" in output
