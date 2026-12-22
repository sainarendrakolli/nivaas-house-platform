from django.contrib import messages
from django.contrib.gis import admin
from django.utils.html import format_html

from . import notify
from .models import Provider, ProviderCategory, ProviderDocument


@admin.register(ProviderCategory)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "code", "group", "parent", "show_in_build_step", "sort_order"]
    list_filter = ["group"]
    prepopulated_fields = {"code": ["name"]}


class DocumentInline(admin.TabularInline):
    model = ProviderDocument
    extra = 0
    fields = ["doc_type", "link", "verified", "created_at"]
    readonly_fields = ["link", "created_at"]

    @admin.display(description="File")
    def link(self, obj):
        return format_html('<a href="{}" target="_blank">Open</a>', obj.file.url) if obj.file else "—"


@admin.register(Provider)
class ProviderAdmin(admin.GISModelAdmin):
    list_display = ["display_name", "category", "base_locality", "status", "submitted_at", "rating_avg", "owner"]
    list_filter = ["status", "category__group", "category"]
    search_fields = ["display_name", "owner__email", "phone"]
    readonly_fields = ["slug", "submitted_at", "verified_at", "verified_by", "created_at"]
    autocomplete_fields = ["owner"]
    filter_horizontal = ["service_areas"]
    inlines = [DocumentInline]
    actions = ["approve", "reject"]
    fieldsets = [
        ("Status", {"fields": ["status", "rejection_reason", "submitted_at", "verified_at", "verified_by"]}),
        ("Profile", {"fields": ["owner", "category", "display_name", "slug", "bio", "phone", "years_experience", "attributes", "is_available"]}),
        ("Location", {"fields": ["base_locality", "base_location", "service_radius_km", "service_areas"]}),
        ("Ratings", {"fields": ["rating_avg", "rating_count"]}),
    ]

    @admin.action(description="Approve selected (emails the partner)")
    def approve(self, request, qs):
        n = 0
        for p in qs.exclude(status=Provider.Status.APPROVED):
            p.mark(Provider.Status.APPROVED, by=request.user)
            p.documents.update(verified=True)
            notify.approved(p)
            n += 1
        self.message_user(request, f"Approved {n} provider(s).", messages.SUCCESS)

    @admin.action(description="Reject selected (set the reason on each profile first)")
    def reject(self, request, qs):
        n = 0
        for p in qs:
            p.mark(Provider.Status.REJECTED, by=request.user, reason=p.rejection_reason or "Documents could not be verified. Please re-upload clear copies.")
            notify.rejected(p)
            n += 1
        self.message_user(request, f"Rejected {n} provider(s).", messages.WARNING)
