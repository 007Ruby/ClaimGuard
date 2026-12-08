from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("reports", "0001_initial"),
    ]

    operations = [
        migrations.AlterField(
            model_name="aireport",
            name="kind",
            field=models.CharField(
                choices=[
                    ("due_date_not_applicable", "Due date marked not applicable"),
                    ("due_date_dismissed", "Suggested due date dismissed"),
                    ("wrong_source", "Due date source marked wrong"),
                    ("chat_answer", "Chat answer marked not helpful"),
                ],
                max_length=30,
            ),
        ),
    ]
