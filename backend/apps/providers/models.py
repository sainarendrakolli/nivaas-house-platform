from django.conf import settings
from django.contrib.contenttypes.fields import GenericRelation
from django.contrib.gis.db import models
from django.core.validators import FileExtensionValidator
from django.utils import timezone
from django.utils.text import slugify

from apps.common.models import BaseModel


class ProviderCategory(models.Model):
    class Group(models.TextChoices):
        DEVELOPER = "developer", "Developer"
        INTERIOR = "interior", "Interior designer"
        SHOP = "shop", "Shop"
        LAND = "land", "Land seller"
        WORKER = "worker", "Worker"
        ORGANIZATION = "organization", "Organization"

    code = models.SlugField(unique=True)
    name = models.CharField(max_length=80)
    group = models.CharField(max_length=20, choices=Group.choices)
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.CASCADE, related_name="children")
    show_in_build_step = models.CharField(max_length=30, blank=True, help_text="Build sidebar step this category feeds")
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["group", "sort_order", "name"]
        verbose_name_plural = "provider categories"

    def __str__(self):
        return self.name


def logo_path(instance, filename):
    return f"providers/{instance.pk}/logo-{filename}"


class ProviderQuerySet(models.QuerySet):
    def public(self):
        return self.filter(status=Provider.Status.APPROVED, owner__is_active=True)


class Provider(BaseModel):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PENDING = "pending", "Pending verification"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        SUSPENDED = "suspended", "Suspended"

    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="provider")
    category = models.ForeignKey(ProviderCategory, on_delete=models.PROTECT, related_name="providers")
    display_name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    bio = models.TextField(blank=True)
    phone = models.CharField(max_length=15, blank=True)
    years_experience = models.PositiveSmallIntegerField(default=0)
    base_locality = models.ForeignKey("geo.Locality", null=True, blank=True, on_delete=models.SET_NULL, related_name="providers")
    base_location = models.PointField(geography=True, null=True, blank=True)
    service_radius_km = models.PositiveSmallIntegerField(default=15)
    service_areas = models.ManyToManyField("geo.Locality", blank=True, related_name="serving_providers")
    attributes = models.JSONField(default=dict, blank=True)
    logo = models.ImageField(upload_to=logo_path, blank=True)
    photos = GenericRelation("listings.Photo")
    is_available = models.BooleanField(default=True, help_text="Workers: currently taking jobs")
    rating_avg = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    rating_count = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.DRAFT, db_index=True)
    rejection_reason = models.TextField(blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")

    objects = ProviderQuerySet.as_manager()

    class Meta:
        ordering = ["-rating_avg", "display_name"]
        indexes = [models.Index(fields=["status", "category"])]

    def __str__(self):
        return self.display_name

    @property
    def group(self):
        return self.category.group

    @property
    def is_verified(self):
        return self.verified_at is not None and self.status == self.Status.APPROVED

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.display_name)[:120] or "provider"
            slug, n = base, 2
            while Provider.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, n = f"{base}-{n}", n + 1
            self.slug = slug
        if self.base_locality_id and not self.base_location:
            self.base_location = self.base_locality.centre
        super().save(*args, **kwargs)

    def mark(self, status, by=None, reason=""):
        self.status = status
        if status == self.Status.PENDING:
            self.submitted_at = timezone.now()
        if status == self.Status.APPROVED and by is not None:
            self.verified_at = timezone.now()
            self.verified_by = by
        if status == self.Status.REJECTED:
            self.verified_at = None
            self.verified_by = by
        self.rejection_reason = reason if status == self.Status.REJECTED else ""
        self.save()


def doc_path(instance, filename):
    return f"providers/{instance.provider_id}/{filename}"


class ProviderDocument(BaseModel):
    class Type(models.TextChoices):
        RERA = "rera", "RERA certificate"
        GST = "gst", "GST certificate"
        ID = "id_proof", "ID proof"
        LICENCE = "licence", "Trade / business licence"
        OTHER = "other", "Other"

    provider = models.ForeignKey(Provider, on_delete=models.CASCADE, related_name="documents")
    doc_type = models.CharField(max_length=12, choices=Type.choices)
    file = models.FileField(upload_to=doc_path, validators=[FileExtensionValidator(["pdf", "jpg", "jpeg", "png"])])
    verified = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.get_doc_type_display()} · {self.provider}"


class TeamMember(BaseModel):
    """Extra people who manage a partner profile (staff of a builder, shop or studio)."""

    class Role(models.TextChoices):
        MANAGER = "manager", "Manager"
        STAFF = "staff", "Staff"

    provider = models.ForeignKey(Provider, on_delete=models.CASCADE, related_name="team")
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="membership")
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.STAFF)

    def __str__(self):
        return f"{self.user} @ {self.provider}"
