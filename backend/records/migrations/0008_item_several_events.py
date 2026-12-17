from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0003_staff_flag"),
        ("records", "0007_due_date_override"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="itemeventlink",
            name="one_active_event_per_item",
        ),
        migrations.AddConstraint(
            model_name="itemeventlink",
            constraint=models.UniqueConstraint(
                condition=models.Q(("unlinked_at__isnull", True)),
                fields=("item", "event"),
                name="one_active_link_per_item_event",
            ),
        ),
    ]
