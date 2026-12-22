from django.contrib.gis.geos import Point
from rest_framework import serializers

from apps.geo.models import Locality
from apps.providers.models import Provider

from .models import BuildProject, Message, Order, Proposal, Requirement, Review, SavedPlace, Thread, WishlistItem


class PartyMini(serializers.Serializer):
    def to_representation(self, p):
        return {"slug": p.slug, "name": p.display_name, "logo": p.logo.url if p.logo else None, "group": p.category.group, "phone": p.phone}


class MessageSerializer(serializers.ModelSerializer):
    mine = serializers.SerializerMethodField()
    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = ["id", "body", "created_at", "mine", "sender_name"]

    def get_mine(self, m):
        return m.sender_id == self.context["request"].user.id

    def get_sender_name(self, m):
        t = m.thread
        return t.provider.display_name if m.sender_id != t.customer_id else (t.customer.name or t.customer.email.split("@")[0])


class ThreadSerializer(serializers.ModelSerializer):
    provider = PartyMini(read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    unread = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Thread
        fields = [
            "id", "kind", "kind_label", "status", "status_label", "subject", "item_type", "item_id", "item_title", "item_url",
            "preferred_date", "preferred_time", "phone", "provider", "customer_name", "customer_email", "role", "unread",
            "last_message", "last_message_at", "created_at",
        ]

    def _partner_side(self, t):
        return self.context["request"].user.partner_provider == t.provider and t.customer_id != self.context["request"].user.id

    def get_role(self, t):
        return "partner" if self._partner_side(t) else "customer"

    def get_unread(self, t):
        return t.provider_unread if self._partner_side(t) else t.customer_unread

    def get_customer_name(self, t):
        return t.customer.name or t.customer.email.split("@")[0]

    def get_customer_email(self, t):
        return t.customer.email if self._partner_side(t) else None

    def get_last_message(self, t):
        m = t.messages.order_by("-created_at").first()
        return m.body[:140] if m else ""


class ThreadCreateSerializer(serializers.Serializer):
    provider = serializers.SlugField()
    kind = serializers.ChoiceField(Thread.Kind.choices, default="enquiry")
    subject = serializers.CharField(max_length=160)
    message = serializers.CharField(max_length=4000)
    item_type = serializers.CharField(max_length=20, required=False, allow_blank=True)
    item_id = serializers.CharField(max_length=64, required=False, allow_blank=True)
    item_title = serializers.CharField(max_length=160, required=False, allow_blank=True)
    item_url = serializers.CharField(max_length=240, required=False, allow_blank=True)
    preferred_date = serializers.DateField(required=False, allow_null=True)
    preferred_time = serializers.CharField(max_length=40, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=15, required=False, allow_blank=True)

    def validate_provider(self, slug):
        p = Provider.objects.public().filter(slug=slug).first()
        if not p:
            raise serializers.ValidationError("This partner isn't available.")
        if p == self.context["request"].user.partner_provider:
            raise serializers.ValidationError("You can't message your own profile.")
        return p

    def validate_item_url(self, v):
        if v and not v.startswith("/"):
            raise serializers.ValidationError("Use a site path like /dashboard/homes/…")
        return v


class WishlistSerializer(serializers.ModelSerializer):
    class Meta:
        model = WishlistItem
        fields = ["id", "item_type", "item_id", "created_at"]


class PlaceSerializer(serializers.ModelSerializer):
    lat = serializers.FloatField(write_only=True)
    lng = serializers.FloatField(write_only=True)
    point = serializers.SerializerMethodField()

    class Meta:
        model = SavedPlace
        fields = ["id", "name", "lat", "lng", "point"]

    def get_point(self, p):
        return {"lat": p.location.y, "lng": p.location.x}

    def validate(self, d):
        if not (-90 <= d["lat"] <= 90 and -180 <= d["lng"] <= 180):
            raise serializers.ValidationError("Invalid coordinates.")
        return d

    def create(self, d):
        return SavedPlace.objects.create(user=d["user"], name=d["name"], location=Point(d["lng"], d["lat"], srid=4326))


class BuildSerializer(serializers.ModelSerializer):
    locality = serializers.SlugRelatedField(slug_field="slug", queryset=Locality.objects.all(), allow_null=True, required=False)
    developer = serializers.SlugRelatedField(slug_field="slug", queryset=Provider.objects.all(), allow_null=True, required=False)
    land_id = serializers.UUIDField(source="land.id", allow_null=True, required=False)
    land = serializers.SerializerMethodField()
    developer_name = serializers.CharField(source="developer.display_name", read_only=True, default=None)

    class Meta:
        model = BuildProject
        fields = ["locality", "land_id", "land", "own_plot", "developer", "developer_name", "estimate", "updated_at"]

    def get_land(self, b):
        if not b.land:
            return None
        l = b.land
        return {"id": str(l.id), "title": l.title, "area_sqyd": l.area_sqyd, "price": l.price, "locality": l.locality.slug, "status": l.status}

    def update(self, b, d):
        from apps.listings.models import Land

        if "land" in d:
            lid = d.pop("land")["id"]
            b.land = Land.objects.filter(pk=lid).first() if lid else None
        for k, v in d.items():
            setattr(b, k, v)
        b.save()
        return b


class OrderLineIn(serializers.Serializer):
    product = serializers.UUIDField()
    variant = serializers.CharField(max_length=40, required=False, allow_blank=True)
    colour = serializers.CharField(max_length=40, required=False, allow_blank=True)
    qty = serializers.IntegerField(min_value=1, max_value=999)


class OrderCreateSerializer(serializers.Serializer):
    items = OrderLineIn(many=True, allow_empty=False)
    address = serializers.CharField(max_length=400)
    phone = serializers.CharField(max_length=15)
    note = serializers.CharField(max_length=300, required=False, allow_blank=True)


class OrderSerializer(serializers.ModelSerializer):
    provider = PartyMini(read_only=True)
    customer_name = serializers.SerializerMethodField()
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Order
        fields = ["id", "number", "provider", "customer_name", "items", "subtotal", "address", "phone", "note", "payment", "status", "status_label", "created_at"]

    def get_customer_name(self, o):
        return o.customer.name or o.customer.email.split("@")[0]


class ReviewSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = ["id", "rating", "body", "author_name", "created_at", "status"]
        read_only_fields = ["status"]

    def get_author_name(self, r):
        n = r.author.name or r.author.email.split("@")[0]
        parts = n.split()
        return f"{parts[0]} {parts[-1][0]}." if len(parts) > 1 else parts[0]

    def validate_rating(self, v):
        if not 1 <= v <= 5:
            raise serializers.ValidationError("Rating must be 1 to 5.")
        return v


class RequirementSerializer(serializers.ModelSerializer):
    locality = serializers.SlugRelatedField(slug_field="slug", queryset=Locality.objects.all(), allow_null=True, required=False)
    locality_name = serializers.CharField(source="locality.name", read_only=True, default=None)
    owner = PartyMini(read_only=True)
    proposals_count = serializers.SerializerMethodField()
    matches = serializers.SerializerMethodField()
    my_proposal = serializers.SerializerMethodField()

    class Meta:
        model = Requirement
        fields = [
            "id", "title", "project_type", "description", "locality", "locality_name", "trades", "scale", "budget", "start",
            "duration", "status", "owner", "proposals_count", "matches", "my_proposal", "created_at",
        ]

    def validate_trades(self, v):
        if not isinstance(v, list) or any(not isinstance(x, str) for x in v):
            raise serializers.ValidationError("A list of trade names.")
        return [x.strip()[:40] for x in v if x.strip()][:12]

    def get_proposals_count(self, r):
        return r.proposals.count()

    def _me(self):
        u = self.context["request"].user
        return u.partner_provider if u.is_authenticated else None

    def get_matches(self, r):
        me = self._me()
        return bool(me and r.matches(me))

    def get_my_proposal(self, r):
        me = self._me()
        p = me and r.proposals.filter(provider=me).first()
        return {"id": str(p.id), "status": p.status, "quote": p.quote} if p else None


class ProposalSerializer(serializers.ModelSerializer):
    provider = PartyMini(read_only=True)
    requirement_title = serializers.CharField(source="requirement.title", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    rating = serializers.DecimalField(source="provider.rating_avg", max_digits=3, decimal_places=2, read_only=True)
    years = serializers.IntegerField(source="provider.years_experience", read_only=True)

    class Meta:
        model = Proposal
        fields = ["id", "requirement", "requirement_title", "provider", "message", "quote", "timeline", "status", "status_label", "rating", "years", "created_at"]
        read_only_fields = ["requirement", "status"]
