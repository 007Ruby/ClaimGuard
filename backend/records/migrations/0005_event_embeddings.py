
import pgvector.django.vector
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0001_vector_extension"),
        ("records", "0004_item_body_and_triage"),
    ]

    operations = [
        migrations.AddField(
            model_name="event",
            name="embedding",
            field=pgvector.django.vector.VectorField(
                blank=True, dimensions=1536, null=True
            ),
        ),
        migrations.AddField(
            model_name="event",
            name="embedding_source_hash",
            field=models.CharField(blank=True, max_length=64),
        ),
    ]
