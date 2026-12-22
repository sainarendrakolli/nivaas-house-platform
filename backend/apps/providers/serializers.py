from django.conf import settings
from django.utils import timezone
from rest_framework import serializers

from apps.geo.models import Locality

from .models import Provider, ProviderCategory, ProviderDocument
from .schema import clean_attributes, schema_json

from .services import GROUP_FOR_ACCOUNT


class CategorySerializer(serializers.ModelSerializer):
    parent = serializers.SlugRelatedField(slug_field="code", read_only=True)
    attribute_schema = serializers.SerializerMethodField()

    class Meta:
        model = ProviderCategory
        fields = ["code", "name", "group", "parent", "show_in_build_step", "attribute_schema"]

    def get_attribute_schema(self, obj):
        return schema_json(obj.group)


class LocalityMini(serializers.ModelSerializer):
    class Meta:
        model = Locality
        fields = ["slug", "name"]


class ProviderPublicSerializer(serializers.ModelSerializer):
    category = serializers.SlugRelatedField(slug_field="code", read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)
    group = serializers.CharField(source="category.group", read_only=True)
    locality = LocalityMini(source="base_locality", read_only=True)
    centre = serializers.SerializerMethodField()
    distance_km = serializers.SerializerMethodField()
    rating = serializers.FloatField(source="rating_avg", read_only=True)
    verified = serializers.SerializerMethodField()
    logo = serializers.ImageField(read_only=True)
    photos = serializers.SerializerMethodField()

    class Meta:
        model = Provider
        fields = [
            "id", "slug", "display_name", "category", "category_name", "group", "bio", "phone", "years_experience",
            "locality", "centre", "distance_km", "service_radius_km", "attributes", "is_available",
            "rating", "rating_count", "verified", "logo", "photos",
        ]
        read_only_fields = ["id", "slug", "rating_count"]

    def get_centre(self, obj):
        p = obj.base_location
        return {"lat": p.y, "lng": p.x} if p else None

    def get_distance_km(self, obj):
        d = getattr(obj, "distance", None)
        return round(d.km, 2) if d is not None else None

    def get_verified(self, obj):
        return obj.is_verified

    def get_photos(self, obj):
        from apps.listings.serializers import PhotoSerializer

        return PhotoSerializer(obj.photos.all(), many=True, context=self.context).data


class DocumentSerializer(serializers.ModelSerializer):
    doc_type_label = serializers.CharField(source="get_doc_type_display", read_only=True)

    class Meta:
        model = ProviderDocument
        fields = ["id", "doc_type", "doc_type_label", "file", "verified", "created_at"]
        read_only_fields = ["verified", "created_at"]

    def validate_file(self, f):
        if f.size > settings.PROVIDER_DOC_MAX_MB * 1024 * 1024:
            raise serializers.ValidationError(f"Files must be under {settings.PROVIDER_DOC_MAX_MB} MB.")
        return f


class ProviderOwnerSerializer(ProviderPublicSerializer):
    category = serializers.SlugRelatedField(slug_field="code", queryset=ProviderCategory.objects.all())
    locality_slug = serializers.SlugRelatedField(source="base_locality", slug_field="slug", queryset=Locality.objects.all(), write_only=True, required=False, allow_null=True)
    documents = DocumentSerializer(many=True, read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    missing = serializers.SerializerMethodField()

    class Meta(ProviderPublicSerializer.Meta):
        fields = ProviderPublicSerializer.Meta.fields + [
            "locality_slug", "status", "status_label", "rejection_reason", "submitted_at", "verified_at", "documents", "missing",
        ]
        read_only_fields = ["id", "slug", "status", "rejection_reason", "submitted_at", "verified_at", "rating_count"]

    def validate_category(self, cat):
        account = self.context["request"].user.account_type
        if cat.group != GROUP_FOR_ACCOUNT.get(account):
            raise serializers.ValidationError(f"Pick a {GROUP_FOR_ACCOUNT.get(account, 'matching')} category for your account.")
        if cat.children.exists():
            raise serializers.ValidationError("Pick a specific category.")
        return cat

    def validate(self, data):
        cat = data.get("category") or getattr(self.instance, "category", None)
        if "attributes" in self.initial_data:
            merged = {**(self.instance.attributes if self.instance else {}), **(self.initial_data.get("attributes") or {})}
            data["attributes"] = clean_attributes(cat.group, merged)
        if "base_locality" in data and data["base_locality"] and (not self.instance or self.instance.base_locality != data["base_locality"]):
            data["base_location"] = data["base_locality"].centre
        return data

    def get_missing(self, obj):
        return missing_for_submit(obj)

    def update(self, instance, validated):
        if instance.status == Provider.Status.REJECTED:
            # A rejected profile goes back for review after changes; it doesn't republish itself.
            if settings.PROVIDER_AUTO_PUBLISH:
                validated["status"] = Provider.Status.PENDING
                instance.submitted_at = timezone.now()
            else:
                validated["status"] = Provider.Status.DRAFT
        return super().update(instance, validated)


def missing_for_submit(p):
    missing = []
    if not p.display_name.strip():
        missing.append("display_name")
    if not p.base_locality_id:
        missing.append("locality")
    if not p.phone.strip():
        missing.append("phone")
    try:
        clean_attributes(p.category.group, p.attributes, strict=True)
    except serializers.ValidationError as e:
        missing += [f"attributes.{k}" for k in e.detail]
    return missing


class ModerationSerializer(ProviderOwnerSerializer):
    owner_email = serializers.EmailField(source="owner.email", read_only=True)

    class Meta(ProviderOwnerSerializer.Meta):
        fields = ProviderOwnerSerializer.Meta.fields + ["owner_email", "created_at"]
