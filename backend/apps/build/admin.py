from django.contrib import admin

from .models import BuildStep, MaterialPrice


@admin.register(BuildStep)
class BuildStepAdmin(admin.ModelAdmin):
    list_display = ["label", "code", "enabled", "soon", "sort_order"]
    list_editable = ["enabled", "soon", "sort_order"]


@admin.register(MaterialPrice)
class MaterialPriceAdmin(admin.ModelAdmin):
    list_display = ["material", "price", "locality", "effective_date", "source"]
    list_filter = ["material", "source"]
    autocomplete_fields = []
