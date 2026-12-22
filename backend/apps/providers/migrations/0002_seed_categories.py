from django.db import migrations

CATEGORIES = [
    # code, name, group, parent, build step, order
    ("developer", "Developer / builder", "developer", None, "developers", 0),
    ("worker", "Workers", "worker", None, "workers", 0),
    ("mason", "Mason", "worker", "worker", "workers", 1),
    ("carpenter", "Carpenter", "worker", "worker", "workers", 2),
    ("electrician", "Electrician", "worker", "worker", "workers", 3),
    ("plumber", "Plumber", "worker", "worker", "workers", 4),
    ("painter", "Painter", "worker", "worker", "workers", 5),
    ("tiler", "Tiler", "worker", "worker", "workers", 6),
    ("welder", "Welder", "worker", "worker", "workers", 7),
    ("site-supervisor", "Site supervisor", "worker", "worker", "workers", 8),
    ("shop", "Shops", "shop", None, "", 0),
    ("paint-shop", "Paint shop", "shop", "shop", "paints", 1),
    ("interior-studio", "Interior studio", "shop", "shop", "interiors", 2),
    ("material-supplier", "Material supplier", "shop", "shop", "budget", 3),
    ("construction-org", "Construction organization", "organization", None, "", 0),
]


def seed(apps, schema_editor):
    Cat = apps.get_model("providers", "ProviderCategory")
    for code, name, group, parent, step, order in CATEGORIES:
        Cat.objects.update_or_create(
            code=code,
            defaults={
                "name": name,
                "group": group,
                "parent": Cat.objects.get(code=parent) if parent else None,
                "show_in_build_step": step,
                "sort_order": order,
            },
        )


class Migration(migrations.Migration):
    dependencies = [("providers", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
