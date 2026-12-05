import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("contracts", "0002_contract_parts"),
        ("records", "0005_event_embeddings"),
    ]

    operations = [
        migrations.AddField(
            model_name="deadline",
            name="source_chunk",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="contracts.contractchunk",
            ),
        ),
        migrations.AddField(
            model_name="deadline",
            name="source_label",
            field=models.CharField(blank=True, max_length=300),
        ),
        migrations.AddField(
            model_name="deadline",
            name="source_quote",
            field=models.TextField(blank=True),
        ),
        migrations.AddField(
            model_name="deadline",
            name="suggestion",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="records.aisuggestion",
            ),
        ),
        migrations.AlterField(
            model_name="aisuggestion",
            name="type",
            field=models.CharField(
                choices=[
                    ("existing_event", "Existing event"),
                    ("new_event", "New event"),
                    ("not_relevant", "Not relevant"),
                    ("time_bar", "Possible time bar"),
                    ("next_step", "Next step"),
                    ("evidence_gap", "Evidence gap"),
                    ("due_date", "Due date"),
                ],
                max_length=20,
            ),
        ),
    ]
