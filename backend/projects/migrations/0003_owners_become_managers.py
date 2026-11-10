from django.db import migrations


def add_owner_memberships(apps, schema_editor):
    """Keep existing owners' access now that access depends on membership."""
    Project = apps.get_model("projects", "Project")
    Membership = apps.get_model("projects", "ProjectMembership")
    for project in Project.objects.all():
        Membership.objects.get_or_create(
            project=project,
            user_id=project.owner_id,
            defaults={"company_id": project.company_id, "role": "manager"},
        )


class Migration(migrations.Migration):
    dependencies = [("projects", "0002_project_membership")]
    operations = [migrations.RunPython(add_owner_memberships, migrations.RunPython.noop)]
