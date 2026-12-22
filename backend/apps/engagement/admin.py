from django.contrib import admin

from .models import BuildProject, Message, Order, Proposal, Requirement, Review, SavedPlace, Thread, WishlistItem


class MessageInline(admin.TabularInline):
    model = Message
    extra = 0
    readonly_fields = ["sender", "body", "created_at"]


@admin.register(Thread)
class ThreadAdmin(admin.ModelAdmin):
    list_display = ["subject", "kind", "status", "customer", "provider", "last_message_at"]
    list_filter = ["kind", "status"]
    search_fields = ["subject", "customer__email", "provider__display_name"]
    inlines = [MessageInline]


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["number", "customer", "provider", "subtotal", "status", "created_at"]
    list_filter = ["status"]
    search_fields = ["number", "customer__email", "provider__display_name"]


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ["provider", "author", "rating", "status", "created_at"]
    list_filter = ["status", "rating"]


class ProposalInline(admin.TabularInline):
    model = Proposal
    extra = 0


@admin.register(Requirement)
class RequirementAdmin(admin.ModelAdmin):
    list_display = ["title", "owner", "status", "created_at"]
    list_filter = ["status"]
    inlines = [ProposalInline]


admin.site.register([WishlistItem, SavedPlace, BuildProject])
