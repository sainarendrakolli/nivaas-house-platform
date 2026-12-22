from django.db import migrations


def forwards(apps, schema_editor):
    Cat = apps.get_model("providers", "ProviderCategory")
    shop = Cat.objects.get(code="shop")
    Cat.objects.update_or_create(
        code="furniture-decor",
        defaults={"name": "Furniture, lighting & decor", "group": "shop", "parent": shop, "show_in_build_step": "interiors", "sort_order": 6},
    )


def backwards(apps, schema_editor):
    apps.get_model("providers", "ProviderCategory").objects.filter(code="furniture-decor").delete()


class Migration(migrations.Migration):
    dependencies = [("providers", "0004_interior_land_shop_categories")]
    operations = [migrations.RunPython(forwards, backwards)]
