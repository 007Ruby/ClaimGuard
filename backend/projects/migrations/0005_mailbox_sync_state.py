from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("projects", "0004_email_forwarding"),
    ]

    operations = [
        migrations.AddField(
            model_name="mailboxconnection",
            name="sync_state",
            field=models.JSONField(blank=True, default=dict),
        ),
    ]
