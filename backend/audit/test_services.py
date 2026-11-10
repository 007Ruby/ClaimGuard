from audit.services import record_audit


def test_records_actor_company_entity_and_changes(user, project, company):
    entry = record_audit(user, "project.updated", project, name={"from": "A", "to": "B"})
    assert entry.actor_user == user
    assert entry.company == company
    assert entry.entity_type == "projects.project"
    assert entry.entity_id == str(project.pk)
    assert entry.before_after == {"name": {"from": "A", "to": "B"}}
