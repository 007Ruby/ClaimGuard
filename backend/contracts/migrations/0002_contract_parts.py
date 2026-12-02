
import django.contrib.postgres.fields
import django.db.models.deletion
import uuid
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0002_usernames"),
        ("contracts", "0001_initial"),
        ("projects", "0003_owners_become_managers"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="ContractPart",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("name", models.CharField(max_length=200)),
                (
                    "position",
                    models.PositiveIntegerField(help_text="Order within the document."),
                ),
                (
                    "precedence_rank",
                    models.PositiveIntegerField(
                        blank=True,
                        help_text="1 takes priority. Empty means not confirmed.",
                        null=True,
                    ),
                ),
            ],
            options={
                "ordering": ["position"],
            },
        ),
        migrations.RemoveConstraint(
            model_name="contractdocument",
            name="unique_precedence_per_project",
        ),
        migrations.AddField(
            model_name="contractchunk",
            name="clause_refs",
            field=django.contrib.postgres.fields.ArrayField(
                base_field=models.CharField(max_length=20), blank=True, default=list
            ),
        ),
        migrations.AddField(
            model_name="contractchunk",
            name="position",
            field=models.PositiveIntegerField(
                default=0, help_text="Order within the version."
            ),
        ),
        migrations.AlterField(
            model_name="contractdocumentversion",
            name="processing_status",
            field=models.CharField(
                choices=[
                    ("pending", "Waiting to be processed"),
                    ("processing", "Processing"),
                    ("ready", "Ready"),
                    ("failed", "Could not be read"),
                    ("superseded", "Replaced by a newer version"),
                ],
                default="pending",
                max_length=12,
            ),
        ),
        migrations.AddField(
            model_name="contractpart",
            name="company",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="+",
                to="accounts.company",
            ),
        ),
        migrations.AddField(
            model_name="contractpart",
            name="document",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="parts",
                to="contracts.contractdocument",
            ),
        ),
        migrations.AddField(
            model_name="contractpart",
            name="project",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="+",
                to="projects.project",
            ),
        ),
        migrations.AddField(
            model_name="contractpart",
            name="rank_confirmed_by",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="+",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AddField(
            model_name="contractchunk",
            name="part",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="chunks",
                to="contracts.contractpart",
            ),
        ),
        migrations.RemoveField(
            model_name="contractdocument",
            name="precedence_rank",
        ),
        migrations.RemoveField(
            model_name="contractdocument",
            name="rank_confirmed_by",
        ),
        migrations.AddConstraint(
            model_name="contractpart",
            constraint=models.UniqueConstraint(
                condition=models.Q(("precedence_rank__isnull", False)),
                fields=("project", "precedence_rank"),
                name="unique_part_precedence_per_project",
            ),
        ),
        migrations.AddConstraint(
            model_name="contractpart",
            constraint=models.UniqueConstraint(
                fields=("document", "name"), name="unique_part_name_per_document"
            ),
        ),
    ]
