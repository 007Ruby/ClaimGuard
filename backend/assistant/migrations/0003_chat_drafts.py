
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("assistant", "0002_citation_snapshots"),
        ("records", "0005_event_embeddings"),
    ]

    operations = [
        migrations.AddField(
            model_name="chatmessage",
            name="draft",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="records.item",
            ),
        ),
    ]
