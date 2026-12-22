from django.conf import settings
from django.contrib.postgres.indexes import GinIndex
from django.contrib.postgres.search import SearchVectorField
from django.db import models

from apps.common.models import BaseModel


class KnowledgeDoc(BaseModel):
    """A help article the assistant can quote. Seeded from apps/assistant/knowledge/*.md; admins add or edit more."""

    class Audience(models.TextChoices):
        ALL = "all", "Everyone"
        CUSTOMER = "customer", "Home buyers / builders"
        PARTNER = "partner", "Partners"

    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=200)
    body = models.TextField()
    audience = models.CharField(max_length=10, choices=Audience.choices, default=Audience.ALL)
    url = models.CharField(max_length=200, blank=True, help_text="Site page this article is about, e.g. /dashboard/budget")
    active = models.BooleanField(default=True)
    from_file = models.BooleanField(default=False, help_text="Re-seeded from the knowledge folder on deploy")

    class Meta:
        ordering = ["title"]

    def __str__(self):
        return self.title


class Chunk(models.Model):
    """One searchable passage: a help article or a live listing/partner, with a full-text vector."""

    source = models.CharField(max_length=20, db_index=True)  # doc, provider, land, listing, product, portfolio, prices
    source_id = models.CharField(max_length=64)
    kind = models.CharField(max_length=30, blank=True)  # e.g. developer, interior, paint, Apartment, Residential
    title = models.CharField(max_length=240)
    text = models.TextField()
    url = models.CharField(max_length=240, blank=True)
    audience = models.CharField(max_length=10, default="all")
    locality = models.CharField(max_length=80, blank=True, db_index=True)
    price = models.BigIntegerField(null=True, blank=True)
    search = SearchVectorField(null=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [GinIndex(fields=["search"], name="chunk_search_gin")]
        constraints = [models.UniqueConstraint(fields=["source", "source_id"], name="uniq_chunk_source")]


class ChatLog(BaseModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    question = models.TextField()
    answer = models.TextField(blank=True)
    sources = models.JSONField(default=list, blank=True)
    mode = models.CharField(max_length=10, default="search")  # llm | search | error
    model = models.CharField(max_length=60, blank=True)
    page = models.CharField(max_length=120, blank=True)
    ms = models.PositiveIntegerField(default=0)
    helpful = models.BooleanField(null=True)

    def __str__(self):
        return self.question[:80]
