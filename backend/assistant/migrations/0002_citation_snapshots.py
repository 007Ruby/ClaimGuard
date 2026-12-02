
import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0002_usernames"),
        ("assistant", "0001_initial"),
        ("contracts", "0002_contract_parts"),
        ("records", "0005_event_embeddings"),
    ]

    operations = [
        migrations.RemoveConstraint(
            model_name="citation",
            name="citation_has_one_source",
        ),
        migrations.AddField(
            model_name="citation",
            name="event",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="records.event",
            ),
        ),
        migrations.AddField(
            model_name="citation",
            name="excerpt",
            field=models.TextField(blank=True, default=""),
        ),
        migrations.AddField(
            model_name="citation",
            name="key",
            field=models.CharField(blank=True, default="", max_length=10),
        ),
        migrations.AddField(
            model_name="citation",
            name="label",
            field=models.CharField(blank=True, default="", max_length=500),
        ),
        migrations.AlterField(
            model_name="citation",
            name="chunk",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="contracts.contractchunk",
            ),
        ),
        migrations.AlterField(
            model_name="citation",
            name="item",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="records.item",
            ),
        ),
        migrations.AlterField(
            model_name="citation",
            name="note",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="assistant.note",
            ),
        ),
        migrations.AddConstraint(
            model_name="citation",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(
                        ("chunk__isnull", True),
                        ("event__isnull", True),
                        ("item__isnull", True),
                    ),
                    models.Q(
                        ("chunk__isnull", False),
                        ("event__isnull", True),
                        ("item__isnull", True),
                        ("note__isnull", True),
                    ),
                    models.Q(
                        ("chunk__isnull", True),
                        ("event__isnull", False),
                        ("item__isnull", True),
                        ("note__isnull", True),
                    ),
                    models.Q(
                        ("chunk__isnull", True),
                        ("event__isnull", True),
                        ("item__isnull", False),
                        ("note__isnull", True),
                    ),
                    _connector="OR",
                ),
                name="citation_has_at_most_one_source",
            ),
        ),
    ]
