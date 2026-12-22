from django.contrib import admin, messages

from .indexer import reindex_all
from .models import ChatLog, Chunk, KnowledgeDoc


@admin.register(KnowledgeDoc)
class KnowledgeDocAdmin(admin.ModelAdmin):
    list_display = ["title", "audience", "url", "active", "from_file", "updated_at"]
    list_filter = ["audience", "active", "from_file"]
    search_fields = ["title", "body"]
    actions = ["rebuild_index"]

    @admin.action(description="Rebuild the assistant's whole search index")
    def rebuild_index(self, request, queryset):
        n = reindex_all()
        self.message_user(request, f"Index rebuilt: {n} chunks.", messages.SUCCESS)


@admin.register(ChatLog)
class ChatLogAdmin(admin.ModelAdmin):
    list_display = ["question", "mode", "helpful", "page", "ms", "created_at"]
    list_filter = ["mode", "helpful"]
    search_fields = ["question", "answer"]
    readonly_fields = [f.name for f in ChatLog._meta.fields]


@admin.register(Chunk)
class ChunkAdmin(admin.ModelAdmin):
    list_display = ["title", "source", "kind", "locality", "price", "updated_at"]
    list_filter = ["source"]
    search_fields = ["title", "text"]
    exclude = ["search"]
