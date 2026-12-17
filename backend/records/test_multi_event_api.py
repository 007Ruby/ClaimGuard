from datetime import date

import pytest

from records import services
from records.models import Event

pytestmark = pytest.mark.django_db


@pytest.fixture
def base(project):
    return f"/api/projects/{project.pk}"


@pytest.fixture
def item(project, user, manager_api):
    return services.create_manual_item(user, project, "Minutes of meeting 18", "Actions on four issues.", date(2026, 12, 1))


@pytest.fixture
def events(project):
    return [Event.objects.create(project=project, title=title) for title in ["Groundwater", "EI-044"]]


def titles(response):
    return [event["title"] for event in response.json()["events"]]


def test_files_an_item_under_several_events(manager_api, base, item, events):
    response = manager_api.post(f"{base}/items/{item.pk}/link/", {"event_ids": [str(e.pk) for e in events]}, format="json")
    assert response.status_code == 200
    assert titles(response) == ["Groundwater", "EI-044"] and response.json()["tab"] == "filed"
    assert response.json()["event_title"] == "Groundwater"


def test_a_single_event_still_moves_the_item(manager_api, base, item, events):
    manager_api.post(f"{base}/items/{item.pk}/link/", {"event_ids": [str(e.pk) for e in events]}, format="json")
    response = manager_api.post(f"{base}/items/{item.pk}/link/", {"event_id": str(events[1].pk)}, format="json")
    assert titles(response) == ["EI-044"]


def test_removing_from_one_event_keeps_the_other(manager_api, base, item, events):
    manager_api.post(f"{base}/items/{item.pk}/link/", {"event_ids": [str(e.pk) for e in events]}, format="json")
    response = manager_api.post(f"{base}/items/{item.pk}/unlink/", {"event_id": str(events[0].pk)}, format="json")
    assert titles(response) == ["EI-044"] and response.json()["tab"] == "filed"
    response = manager_api.post(f"{base}/items/{item.pk}/unlink/")
    assert titles(response) == [] and response.json()["tab"] == "action"


def test_refuses_no_events_and_other_projects_events(manager_api, base, item, other_project):
    assert manager_api.post(f"{base}/items/{item.pk}/link/", {"event_ids": []}, format="json").status_code == 400
    foreign = Event.objects.create(project=other_project, title="Foreign")
    response = manager_api.post(f"{base}/items/{item.pk}/link/", {"event_ids": [str(foreign.pk)]}, format="json")
    assert response.status_code == 400


def test_the_item_shows_on_each_events_timeline(manager_api, base, item, events):
    manager_api.post(f"{base}/items/{item.pk}/link/", {"event_ids": [str(e.pk) for e in events]}, format="json")
    for event in events:
        timeline = manager_api.get(f"{base}/events/{event.pk}/").json()["timeline"]
        assert any(entry["id"] == str(item.pk) for entry in timeline)
