"""Keep the assistant's index in step with what partners publish."""

import logging

from django.db import transaction
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from . import indexer

log = logging.getLogger(__name__)


def later(fn, *args):
    def run():
        try:
            fn(*args)
        except Exception:  # the index must never break a save
            log.exception("assistant index update failed")

    transaction.on_commit(run)


def wire():
    from apps.build.models import MaterialPrice
    from apps.engagement.models import Review
    from apps.listings.models import Land, PortfolioProject, Product, PropertyListing, Unit
    from apps.providers.models import Provider

    from .models import KnowledgeDoc

    pairs = [(Provider, "provider", indexer.index_provider), (Land, "land", indexer.index_land), (PropertyListing, "listing", indexer.index_listing),
             (Product, "product", indexer.index_product), (PortfolioProject, "portfolio", indexer.index_portfolio), (KnowledgeDoc, "doc", indexer.index_doc)]
    for model, source, fn in pairs:
        post_save.connect(lambda sender, instance, raw=False, fn=fn, **kw: None if raw else later(fn, instance), sender=model, weak=False)
        post_delete.connect(lambda sender, instance, source=source, **kw: later(indexer.drop, source, instance.pk), sender=model, weak=False)
    post_save.connect(lambda sender, instance, raw=False, **kw: None if raw else later(indexer.index_listing, instance.listing), sender=Unit, weak=False)
    post_save.connect(lambda sender, instance, raw=False, **kw: None if raw else later(indexer.index_provider, instance.provider), sender=Review, weak=False)
    post_save.connect(lambda sender, instance, raw=False, **kw: None if raw else later(indexer.index_prices), sender=MaterialPrice, weak=False)


wire()
