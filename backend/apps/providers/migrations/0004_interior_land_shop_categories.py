from django.db import migrations


def forwards(apps, schema_editor):
    Cat = apps.get_model("providers", "ProviderCategory")
    Provider = apps.get_model("providers", "Provider")
    User = apps.get_model("accounts", "User")

    # Interiors become their own account type instead of a kind of shop.
    Cat.objects.filter(code="interior-studio").update(group="interior", parent=None, sort_order=0, name="Interior designer / studio")
    User.objects.filter(provider__category__code="interior-studio").update(account_type="interior")

    shop = Cat.objects.get(code="shop")
    for code, name, step, order in [
        ("tiles-sanitary", "Tiles & sanitary", "materials", 4),
        ("hardware-electrical", "Hardware & electrical", "materials", 5),
    ]:
        Cat.objects.update_or_create(code=code, defaults={"name": name, "group": "shop", "parent": shop, "show_in_build_step": step, "sort_order": order})
    Cat.objects.filter(code="material-supplier").update(name="Building materials (cement, steel, bricks)", show_in_build_step="materials")
    Cat.objects.update_or_create(code="land-seller", defaults={"name": "Land seller / agent", "group": "land", "parent": None, "show_in_build_step": "lands", "sort_order": 0})


def backwards(apps, schema_editor):
    Cat = apps.get_model("providers", "ProviderCategory")
    Cat.objects.filter(code="interior-studio").update(group="shop", parent=Cat.objects.get(code="shop"))


class Migration(migrations.Migration):
    dependencies = [("providers", "0003_logo_and_groups"), ("accounts", "0005_more_account_types")]
    operations = [migrations.RunPython(forwards, backwards)]
