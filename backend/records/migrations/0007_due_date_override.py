from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("records", "0006_due_date_sources"),
    ]

    operations = [
        migrations.AddField(
            model_name="deadline",
            name="calculated_due_date",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="deadline",
            name="due_date_override",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="deadline",
            name="override_reason",
            field=models.TextField(blank=True),
        ),
    ]
