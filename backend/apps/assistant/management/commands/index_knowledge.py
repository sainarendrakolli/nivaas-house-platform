from django.core.management.base import BaseCommand

from apps.assistant.indexer import reindex_all


class Command(BaseCommand):
    help = "Load help articles from apps/assistant/knowledge and rebuild the assistant's search index."

    def handle(self, *args, **opts):
        n = reindex_all()
        self.stdout.write(self.style.SUCCESS(f"Assistant index: {n} chunks."))
