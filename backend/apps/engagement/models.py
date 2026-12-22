"""Everything that connects a customer to a partner.

Thread/Message   enquiries, consultation and site-visit bookings, worker job requests (one conversation each)
WishlistItem     saved homes, units and plots;  SavedPlace  places to measure distance from in Compare
BuildProject     the customer's build workspace (land, estimate, chosen developer)
Order            a shop order (cash on delivery for now; server prices every line)
Review           only after a real enquiry or order with that partner
Requirement      organizations/developers post work; partners send Proposals
"""

from django.conf import settings
from django.contrib.gis.db import models
from django.db.models import Avg, Count, Q

from apps.common.models import BaseModel

User = settings.AUTH_USER_MODEL


class Thread(BaseModel):
    class Kind(models.TextChoices):
        ENQUIRY = "enquiry", "Enquiry"
        CONSULTATION = "consultation", "Consultation booking"
        SITE_VISIT = "site_visit", "Site visit"
        PAINTER_VISIT = "painter_visit", "Painter visit"
        JOB = "job", "Job request"

    class Status(models.TextChoices):
        OPEN = "open", "Waiting for reply"
        ACCEPTED = "accepted", "Accepted"
        DECLINED = "declined", "Declined"
        DONE = "done", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    customer = models.ForeignKey(User, on_delete=models.CASCADE, related_name="threads")
    provider = models.ForeignKey("providers.Provider", on_delete=models.CASCADE, related_name="threads")
    kind = models.CharField(max_length=15, choices=Kind.choices, default=Kind.ENQUIRY)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN, db_index=True)
    subject = models.CharField(max_length=160)
    item_type = models.CharField(max_length=20, blank=True)
    item_id = models.CharField(max_length=64, blank=True)
    item_title = models.CharField(max_length=160, blank=True)
    item_url = models.CharField(max_length=240, blank=True)
    preferred_date = models.DateField(null=True, blank=True)
    preferred_time = models.CharField(max_length=40, blank=True)
    phone = models.CharField(max_length=15, blank=True)
    last_message_at = models.DateTimeField(auto_now_add=True, db_index=True)
    customer_unread = models.PositiveIntegerField(default=0)
    provider_unread = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-last_message_at"]

    def __str__(self):
        return f"{self.subject} ({self.customer} → {self.provider})"


class Message(BaseModel):
    thread = models.ForeignKey(Thread, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name="+")
    body = models.TextField(max_length=4000)

    class Meta:
        ordering = ["created_at"]


class WishlistItem(BaseModel):
    class Type(models.TextChoices):
        PROPERTY = "property", "Home"
        UNIT = "unit", "Unit"
        LAND = "land", "Plot"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="wishlist")
    item_type = models.CharField(max_length=10, choices=Type.choices)
    item_id = models.CharField(max_length=64)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["user", "item_type", "item_id"], name="uniq_wishlist_item")]


class SavedPlace(BaseModel):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="places")
    name = models.CharField(max_length=60)
    location = models.PointField(geography=True)

    class Meta:
        ordering = ["created_at"]


class BuildProject(BaseModel):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="build")
    locality = models.ForeignKey("geo.Locality", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    land = models.ForeignKey("listings.Land", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    own_plot = models.JSONField(default=dict, blank=True, help_text="{area_sqyd, locality, note} when the user already owns land")
    developer = models.ForeignKey("providers.Provider", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    estimate = models.JSONField(default=dict, blank=True)


class Order(BaseModel):
    class Status(models.TextChoices):
        PLACED = "placed", "Placed"
        CONFIRMED = "confirmed", "Confirmed"
        DISPATCHED = "dispatched", "Out for delivery"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    number = models.CharField(max_length=12, unique=True)
    customer = models.ForeignKey(User, on_delete=models.CASCADE, related_name="orders")
    provider = models.ForeignKey("providers.Provider", on_delete=models.PROTECT, related_name="orders")
    items = models.JSONField(default=list)
    subtotal = models.PositiveBigIntegerField()
    address = models.TextField(max_length=400)
    phone = models.CharField(max_length=15)
    note = models.CharField(max_length=300, blank=True)
    payment = models.CharField(max_length=10, default="cod")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PLACED, db_index=True)

    def __str__(self):
        return f"#{self.number}"


class Review(BaseModel):
    class Status(models.TextChoices):
        PUBLISHED = "published", "Published"
        HIDDEN = "hidden", "Hidden by admin"

    provider = models.ForeignKey("providers.Provider", on_delete=models.CASCADE, related_name="reviews")
    author = models.ForeignKey(User, on_delete=models.CASCADE, related_name="reviews")
    rating = models.PositiveSmallIntegerField()
    body = models.TextField(max_length=2000, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PUBLISHED, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["provider", "author"], name="one_review_per_partner")]

    @staticmethod
    def refresh_rating(provider):
        agg = provider.reviews.filter(status="published").aggregate(a=Avg("rating"), n=Count("id"))
        provider.rating_avg = round(agg["a"] or 0, 2)
        provider.rating_count = agg["n"]
        provider.save(update_fields=["rating_avg", "rating_count", "updated_at"])

    @staticmethod
    def can_review(user, provider):
        if not user.is_authenticated or provider.owner_id == user.id:
            return False
        return Thread.objects.filter(customer=user, provider=provider).exclude(status="cancelled").exists() or Order.objects.filter(
            customer=user, provider=provider
        ).exclude(status="cancelled").exists()


class Requirement(BaseModel):
    class Status(models.TextChoices):
        OPEN = "open", "Open"
        CLOSED = "closed", "Closed"

    owner = models.ForeignKey("providers.Provider", on_delete=models.CASCADE, related_name="requirements")
    title = models.CharField(max_length=160)
    project_type = models.CharField(max_length=60, blank=True)
    description = models.TextField(blank=True)
    locality = models.ForeignKey("geo.Locality", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    trades = models.JSONField(default=list, blank=True, help_text="Who you need: Developer, Mason, Electrician…")
    scale = models.CharField(max_length=80, blank=True)
    budget = models.CharField(max_length=60, blank=True)
    start = models.CharField(max_length=40, blank=True)
    duration = models.CharField(max_length=40, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN, db_index=True)

    def matches(self, provider):
        """Does this partner fit what the requirement asks for (by group or trade name)?"""
        if not self.trades:
            return True
        wanted = {t.lower() for t in self.trades}
        names = {provider.category.group, provider.category.name.lower(), provider.category.code}
        if provider.category.parent_id:
            names.add(provider.category.parent.name.lower())
        return any(w in n or n in w for w in wanted for n in names if n)


class Proposal(BaseModel):
    class Status(models.TextChoices):
        SENT = "sent", "Sent"
        SHORTLISTED = "shortlisted", "Shortlisted"
        DECLINED = "declined", "Declined"

    requirement = models.ForeignKey(Requirement, on_delete=models.CASCADE, related_name="proposals")
    provider = models.ForeignKey("providers.Provider", on_delete=models.CASCADE, related_name="proposals")
    message = models.TextField(max_length=3000)
    quote = models.PositiveBigIntegerField(null=True, blank=True)
    timeline = models.CharField(max_length=60, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.SENT)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["requirement", "provider"], name="one_proposal_per_partner")]


def visible_requirements(provider):
    return Requirement.objects.filter(status="open").exclude(owner=provider).filter(Q(owner__status="approved"))
