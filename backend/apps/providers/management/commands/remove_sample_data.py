"""Delete the sample partners (and their listings and photos) created by seed_providers / seed_listings.

Safe to run any time; real accounts are never touched. Runs automatically on backend start.
"""

from django.core.management.base import BaseCommand

from apps.accounts.models import User
from apps.listings.models import Land, Photo, PortfolioProject, Product, PropertyListing


class Command(BaseCommand):
    help = "Remove sample providers, their listings and photo files."

    def handle(self, *args, **opts):
        users = User.objects.filter(email__startswith="sample+", email__endswith="@nivaas.local")
        if not users.exists():
            self.stdout.write("No sample data.")
            return
        photos = 0
        for m in (Land, Product, PropertyListing, PortfolioProject):
            for item in m.objects.filter(provider__owner__in=users).prefetch_related("photos"):
                for ph in item.photos.all():
                    ph.image.delete(save=False)
                    photos += 1
                item.photos.all().delete()
        for u in users.select_related("provider"):
            prov = getattr(u, "provider", None)
            if prov:
                for ph in Photo.objects.filter(object_id=prov.id):
                    ph.image.delete(save=False)
                    ph.delete()
                if prov.logo:
                    prov.logo.delete(save=False)
        n = users.count()
        users.delete()
        self.stdout.write(self.style.WARNING(f"Removed {n} sample partners and {photos} listing photos."))
