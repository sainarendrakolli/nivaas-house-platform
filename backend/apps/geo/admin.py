from django.contrib.gis import admin

from .models import City, Locality


@admin.register(City)
class CityAdmin(admin.GISModelAdmin):
    list_display = ["name", "state", "is_live"]
    list_filter = ["is_live"]
    prepopulated_fields = {"slug": ["name"]}


@admin.register(Locality)
class LocalityAdmin(admin.GISModelAdmin):
    list_display = ["name", "city", "pincode"]
    list_filter = ["city"]
    search_fields = ["name", "pincode"]
    prepopulated_fields = {"slug": ["name"]}
