"""Things partners publish for customers: lands, shop products, property listings and past work.

Each belongs to a Provider and is public while it's active and its provider is public.
Photos attach to any of them (and to a Provider's own gallery) through the generic Photo model.
"""

import uuid

from django.contrib.contenttypes.fields import GenericForeignKey, GenericRelation
from django.contrib.contenttypes.models import ContentType
from django.contrib.gis.db import models

from apps.common.models import BaseModel


def photo_path(instance, filename):
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "jpg"
    return f"photos/{instance.content_type.model}/{instance.object_id}/{uuid.uuid4().hex[:12]}.{ext}"


class Photo(BaseModel):
    content_type = models.ForeignKey(ContentType, on_delete=models.CASCADE)
    object_id = models.UUIDField(db_index=True)
    target = GenericForeignKey("content_type", "object_id")
    image = models.ImageField(upload_to=photo_path)
    caption = models.CharField(max_length=120, blank=True)
    room = models.CharField(max_length=40, blank=True, help_text="Room name for walkthrough photos, e.g. Kitchen. Blank = general photo.")
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "created_at"]

    def provider(self):
        """The partner profile this photo belongs to (a provider's own gallery, or one of its listings)."""
        from apps.providers.models import Provider

        t = self.target
        return t if isinstance(t, Provider) else getattr(t, "provider", None)


class PublicQuerySet(models.QuerySet):
    def public(self):
        from apps.providers.models import Provider

        return self.filter(status="active", admin_hidden=False, provider__status=Provider.Status.APPROVED, provider__owner__is_active=True)


class Listed(BaseModel):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        HIDDEN = "hidden", "Hidden"
        SOLD = "sold", "Sold"

    provider = models.ForeignKey("providers.Provider", on_delete=models.CASCADE, related_name="%(class)ss")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ACTIVE, db_index=True)
    admin_hidden = models.BooleanField(default=False, help_text="Hidden from customers by a moderator")
    photos = GenericRelation(Photo)

    objects = PublicQuerySet.as_manager()

    class Meta:
        abstract = True
        ordering = ["-created_at"]


class Located(models.Model):
    locality = models.ForeignKey("geo.Locality", on_delete=models.PROTECT, related_name="+")
    location = models.PointField(geography=True, null=True, blank=True)

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        # `relocate` = the locality changed and no exact pin was given: move the point to the locality centre.
        if self.locality_id and (not self.location or kwargs.pop("relocate", False)):
            self.location = self.locality.centre
        super().save(*args, **kwargs)


class Land(Listed, Located):
    class Type(models.TextChoices):
        RESIDENTIAL = "Residential", "Residential"
        COMMERCIAL = "Commercial", "Commercial"
        AGRICULTURAL = "Agricultural", "Agricultural"

    title = models.CharField(max_length=120)
    land_type = models.CharField(max_length=15, choices=Type.choices, default=Type.RESIDENTIAL)
    area_sqyd = models.PositiveIntegerField()
    price = models.PositiveBigIntegerField(help_text="Total price in ₹")
    facing = models.CharField(max_length=10, blank=True)
    road = models.CharField(max_length=40, blank=True, help_text="e.g. 40 ft road")
    approvals = models.CharField(max_length=80, blank=True, help_text="e.g. HMDA approved")
    features = models.JSONField(default=list, blank=True)
    description = models.TextField(blank=True)
    featured = models.BooleanField(default=False)

    def __str__(self):
        return self.title


class Product(Listed):
    class Kind(models.TextChoices):
        PAINT = "paint", "Paint"
        PRIMER = "primer", "Primer / putty"
        CEMENT = "cement", "Cement"
        STEEL = "steel", "Steel"
        SAND = "sand", "Sand & aggregate"
        BRICKS = "bricks", "Bricks & blocks"
        TILES = "tiles", "Tiles"
        SANITARY = "sanitary", "Sanitary & bath"
        ELECTRICAL = "electrical", "Electrical"
        HARDWARE = "hardware", "Hardware"
        FURNITURE = "furniture", "Furniture"
        LIGHTING = "lighting", "Lighting"
        DECOR = "decor", "Decor & furnishing"
        OTHER = "other", "Other"

    PAINT_KINDS = ["paint", "primer"]
    INTERIOR_KINDS = ["furniture", "lighting", "decor"]

    kind = models.CharField(max_length=12, choices=Kind.choices, default=Kind.OTHER)
    name = models.CharField(max_length=120)
    brand = models.CharField(max_length=60, blank=True)
    finish = models.CharField(max_length=80, blank=True, help_text="e.g. Interior · Matt")
    unit = models.CharField(max_length=20, default="piece", help_text="Unit the price is for: litre, bag, kg, sq ft…")
    variants = models.JSONField(default=list, blank=True, help_text='[{"label": "4 L", "price": 2700}]')
    colours = models.JSONField(default=list, blank=True)
    price = models.PositiveIntegerField(help_text="Lowest price in ₹")
    description = models.TextField(blank=True)
    in_stock = models.BooleanField(default=True)

    def __str__(self):
        return self.name


class PropertyListing(Listed, Located):
    class Kind(models.TextChoices):
        APARTMENT = "Apartment", "Apartment"
        VILLA = "Villa", "Villa"
        HOUSE = "Independent house", "Independent house"

    title = models.CharField(max_length=120)
    kind = models.CharField(max_length=20, choices=Kind.choices, default=Kind.APARTMENT)
    towers = models.PositiveSmallIntegerField(default=1)
    floors = models.PositiveSmallIntegerField(default=1)
    units_per_floor = models.PositiveSmallIntegerField(default=1)
    bhk = models.PositiveSmallIntegerField(default=2)
    built_up_sqft = models.PositiveIntegerField()
    price_per_sqft = models.PositiveIntegerField()
    possession = models.CharField(max_length=40, default="Ready to move")
    amenities = models.JSONField(default=list, blank=True)
    rera_no = models.CharField(max_length=30, blank=True)
    description = models.TextField(blank=True)

    def __str__(self):
        return self.title


class PortfolioProject(Listed, Located):
    title = models.CharField(max_length=120)
    kind = models.CharField(max_length=40, default="Independent house", help_text="Villa, Apartment, Interior…")
    year = models.PositiveSmallIntegerField(null=True, blank=True)
    area_sqft = models.PositiveIntegerField(null=True, blank=True)
    bhk = models.PositiveSmallIntegerField(default=2)
    actual_cost = models.PositiveBigIntegerField(null=True, blank=True, help_text="What the build actually cost in ₹ (private; improves the budget estimator)")
    quality = models.CharField(max_length=10, blank=True, help_text="basic / standard / premium")
    description = models.TextField(blank=True)

    def __str__(self):
        return self.title


TOWER_NAMES = "ABCDEFGHJKLMNPQRSTUVWXYZ"


def unit_price(sqft, rate, floor):
    """Base price with a 0.5% premium per floor above the first, rounded to the nearest ₹10,000."""
    raw = sqft * rate * (1000 + 5 * (floor - 1)) // 1000
    return (raw + 5000) // 10000 * 10000
FACINGS = ["East", "West", "North", "South"]


class Unit(BaseModel):
    """One flat/house in a listing. Generated from towers × floors × units per floor; the developer edits each."""

    class Status(models.TextChoices):
        AVAILABLE = "available", "Available"
        HELD = "held", "On hold"
        BOOKED = "booked", "Booked"
        SOLD = "sold", "Sold"

    listing = models.ForeignKey(PropertyListing, on_delete=models.CASCADE, related_name="units")
    tower = models.CharField(max_length=10, default="A")
    floor = models.PositiveSmallIntegerField(default=1)
    unit_no = models.CharField(max_length=16)
    bhk = models.PositiveSmallIntegerField(default=2)
    carpet_sqft = models.PositiveIntegerField(default=0)
    built_up_sqft = models.PositiveIntegerField(default=0)
    facing = models.CharField(max_length=10, blank=True)
    price = models.PositiveBigIntegerField(default=0)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.AVAILABLE)
    edited = models.BooleanField(default=False, help_text="Changed by the developer; protects it from auto-regeneration")

    class Meta:
        ordering = ["tower", "-floor", "unit_no"]
        constraints = [models.UniqueConstraint(fields=["listing", "tower", "unit_no"], name="uniq_unit_no")]

    @staticmethod
    def generate(listing):
        """Replace the listing's units with a fresh grid from its structure fields."""
        listing.units.all().delete()
        rows = []
        for t in range(min(listing.towers, len(TOWER_NAMES))):
            for f in range(1, listing.floors + 1):
                for u in range(1, listing.units_per_floor + 1):
                    price = unit_price(listing.built_up_sqft, listing.price_per_sqft, f)
                    rows.append(Unit(
                        listing=listing, tower=TOWER_NAMES[t], floor=f, unit_no=f"{TOWER_NAMES[t]}-{f}{u:02d}", bhk=listing.bhk,
                        built_up_sqft=listing.built_up_sqft, carpet_sqft=round(listing.built_up_sqft * 0.75), facing=FACINGS[(u - 1 + t) % 4], price=price,
                    ))
        Unit.objects.bulk_create(rows)
        listing.save(update_fields=["updated_at"])  # re-runs post_save hooks (assistant index) now that units exist
