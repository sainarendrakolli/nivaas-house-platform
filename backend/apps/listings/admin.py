from django.contrib.contenttypes.admin import GenericTabularInline
from django.contrib.gis import admin
from django.utils.html import format_html

from .models import Land, Photo, PortfolioProject, Product, PropertyListing


class PhotoInline(GenericTabularInline):
    model = Photo
    extra = 0
    fields = ["preview", "image", "caption", "sort_order"]
    readonly_fields = ["preview"]

    @admin.display(description="")
    def preview(self, obj):
        return format_html('<img src="{}" style="height:60px;border-radius:6px">', obj.image.url) if obj.image else ""


class ListedAdmin(admin.GISModelAdmin):
    list_filter = ["status"]
    inlines = [PhotoInline]
    autocomplete_fields = ["provider"]
    actions = ["hide", "activate"]

    @admin.action(description="Hide selected")
    def hide(self, request, qs):
        qs.update(status="hidden")

    @admin.action(description="Make selected active")
    def activate(self, request, qs):
        qs.update(status="active")


@admin.register(Land)
class LandAdmin(ListedAdmin):
    list_display = ["title", "land_type", "locality", "area_sqyd", "price", "status", "featured", "provider"]
    list_filter = ["status", "land_type", "featured", "locality"]
    search_fields = ["title", "provider__display_name"]


@admin.register(Product)
class ProductAdmin(ListedAdmin):
    list_display = ["name", "brand", "kind", "price", "unit", "in_stock", "status", "provider"]
    list_filter = ["status", "kind", "in_stock"]
    search_fields = ["name", "brand", "provider__display_name"]


@admin.register(PropertyListing)
class PropertyListingAdmin(ListedAdmin):
    list_display = ["title", "kind", "locality", "floors", "units_per_floor", "bhk", "price_per_sqft", "status", "provider"]
    list_filter = ["status", "kind", "locality"]
    search_fields = ["title", "provider__display_name"]


@admin.register(PortfolioProject)
class PortfolioAdmin(ListedAdmin):
    list_display = ["title", "kind", "locality", "year", "status", "provider"]
    search_fields = ["title", "provider__display_name"]
