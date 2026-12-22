import uuid

import django.contrib.postgres.indexes
import django.contrib.postgres.search
import django.db.models.deletion
from django.conf import settings
from django.contrib.postgres.operations import TrigramExtension
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True
    dependencies = [migrations.swappable_dependency(settings.AUTH_USER_MODEL)]

    operations = [
        TrigramExtension(),
        migrations.CreateModel(
            name="KnowledgeDoc",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("slug", models.SlugField(max_length=120, unique=True)),
                ("title", models.CharField(max_length=200)),
                ("body", models.TextField()),
                ("audience", models.CharField(choices=[("all", "Everyone"), ("customer", "Home buyers / builders"), ("partner", "Partners")], default="all", max_length=10)),
                ("url", models.CharField(blank=True, help_text="Site page this article is about, e.g. /dashboard/budget", max_length=200)),
                ("active", models.BooleanField(default=True)),
                ("from_file", models.BooleanField(default=False, help_text="Re-seeded from the knowledge folder on deploy")),
            ],
            options={"ordering": ["title"]},
        ),
        migrations.CreateModel(
            name="Chunk",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("source", models.CharField(db_index=True, max_length=20)),
                ("source_id", models.CharField(max_length=64)),
                ("kind", models.CharField(blank=True, max_length=30)),
                ("title", models.CharField(max_length=240)),
                ("text", models.TextField()),
                ("url", models.CharField(blank=True, max_length=240)),
                ("audience", models.CharField(default="all", max_length=10)),
                ("locality", models.CharField(blank=True, db_index=True, max_length=80)),
                ("price", models.BigIntegerField(blank=True, null=True)),
                ("search", django.contrib.postgres.search.SearchVectorField(null=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "indexes": [django.contrib.postgres.indexes.GinIndex(fields=["search"], name="chunk_search_gin")],
                "constraints": [models.UniqueConstraint(fields=("source", "source_id"), name="uniq_chunk_source")],
            },
        ),
        migrations.CreateModel(
            name="ChatLog",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("question", models.TextField()),
                ("answer", models.TextField(blank=True)),
                ("sources", models.JSONField(blank=True, default=list)),
                ("mode", models.CharField(default="search", max_length=10)),
                ("model", models.CharField(blank=True, max_length=60)),
                ("page", models.CharField(blank=True, max_length=120)),
                ("ms", models.PositiveIntegerField(default=0)),
                ("helpful", models.BooleanField(null=True)),
                ("user", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="+", to=settings.AUTH_USER_MODEL)),
            ],
            options={"ordering": ["-created_at"], "abstract": False},
        ),
    ]
