"""Who may be added to a project. One switch, so the rule can tighten later without a rewrite."""
from django.conf import settings


def members_can_come_from_any_company():
    # True for now: anyone can be added by username. Set to False to limit
    # projects to people in the project's own company, as before.
    return settings.PROJECT_MEMBERS_FROM_ANY_COMPANY


def can_join(user, project):
    return members_can_come_from_any_company() or user.company_id == project.company_id
