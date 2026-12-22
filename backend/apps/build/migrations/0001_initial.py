import uuid

import django.db.models.deletion
from django.db import migrations, models

STEPS = [
    ("overview", "Overview", False), ("lands", "Lands", False), ("budget", "Budget estimate", False), ("design", "House design", True),
    ("developers", "Developers", False), ("interiors", "Interiors", False), ("paints", "Paints", False), ("materials", "Materials", False),
    ("workers", "Workers", False),
]
# Starting city-wide rates for Hyderabad. Admins update them in the admin panel or the website's admin page.
PRICES = {"cement": 380, "steel": 64, "sand": 52, "aggregate": 44, "bricks": 9, "labour_economy": 330, "labour_standard": 380, "labour_premium": 450}


def seed(apps, schema_editor):
    from datetime import date

    Step = apps.get_model("build", "BuildStep")
    for i, (code, label, soon) in enumerate(STEPS):
        Step.objects.get_or_create(code=code, defaults={"label": label, "soon": soon, "sort_order": i})
    Price = apps.get_model("build", "MaterialPrice")
    for m, p in PRICES.items():
        if not Price.objects.filter(material=m).exists():
            Price.objects.create(material=m, price=p, effective_date=date.today(), source="initial")


class Migration(migrations.Migration):
    initial = True
    dependencies = [("geo", "0001_initial")]

    operations = [
        migrations.CreateModel(
            name="BuildStep",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("code", models.SlugField(unique=True, help_text="overview, lands, budget, design, developers, interiors, paints, materials, workers")),
                ("label", models.CharField(max_length=40)),
                ("enabled", models.BooleanField(default=True)),
                ("soon", models.BooleanField(default=False, help_text="Show a 'Soon' badge")),
                ("sort_order", models.PositiveSmallIntegerField(default=0)),
            ],
            options={"ordering": ["sort_order"]},
        ),
        migrations.CreateModel(
            name="MaterialPrice",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("material", models.CharField(max_length=20, choices=[("cement", "Cement (OPC 53)"), ("steel", "TMT steel Fe550"), ("sand", "Sand (M-sand)"), ("aggregate", "Aggregate 20 mm"), ("bricks", "Red bricks"), ("labour_economy", "Labour, economy (per sq ft)"), ("labour_standard", "Labour, standard (per sq ft)"), ("labour_premium", "Labour, premium (per sq ft)")])),
                ("price", models.DecimalField(decimal_places=2, max_digits=10)),
                ("effective_date", models.DateField()),
                ("source", models.CharField(default="admin", max_length=20)),
                ("locality", models.ForeignKey(blank=True, help_text="Empty = whole city", null=True, on_delete=django.db.models.deletion.CASCADE, related_name="+", to="geo.locality")),
            ],
            options={"ordering": ["material", "-effective_date", "-created_at"], "indexes": [models.Index(fields=["material", "locality", "-effective_date"], name="build_mater_materia_idx")]},
        ),
        migrations.RunPython(seed, migrations.RunPython.noop),
    ]
