import re

from django.db import migrations, models


def fill_usernames(apps, schema_editor):
    """Give existing accounts a username based on their old Microsoft ID."""
    User = apps.get_model("accounts", "User")
    taken = set()
    for user in User.objects.order_by("created_at"):
        base = re.sub(r"[^a-z0-9._-]", "", (user.entra_user_id or "user").lower())[:24] or "user"
        candidate, number = base, 1
        while candidate in taken:
            number += 1
            candidate = f"{base}{number}"
        taken.add(candidate)
        user.username = candidate
        user.save(update_fields=["username"])


class Migration(migrations.Migration):
    dependencies = [("accounts", "0001_initial")]

    operations = [
        migrations.AddField(model_name="user", name="username", field=models.CharField(max_length=30, null=True)),
        migrations.RunPython(fill_usernames, migrations.RunPython.noop),
        migrations.AlterField(model_name="user", name="username", field=models.CharField(max_length=30, unique=True)),
        migrations.AlterField(
            model_name="user",
            name="entra_user_id",
            field=models.CharField(blank=True, max_length=64, null=True, unique=True),
        ),
        migrations.AlterField(
            model_name="company",
            name="entra_tenant_id",
            field=models.CharField(blank=True, max_length=64, null=True, unique=True),
        ),
    ]
