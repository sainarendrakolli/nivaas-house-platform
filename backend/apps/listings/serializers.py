from django.conf import settings
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers

from apps.geo.models import Locality

from django.contrib.gis.geos import Point

from .models import Land, Photo, PortfolioProject, Product, PropertyListing, Unit

IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}


def validate_image(f):
    if f.size > settings.PHOTO_MAX_MB * 1024 * 1024:
        raise serializers.ValidationError({"image": [f"Photos must be under {settings.PHOTO_MAX_MB} MB."]})
    try:
        img = Image.open(f)
        fmt = img.format
        img.verify()
    except (UnidentifiedImageError, OSError, SyntaxError):
        raise serializers.ValidationError({"image": ["That file isn't a readable image."]})
    finally:
        f.seek(0)
    if fmt not in IMAGE_FORMATS:
        raise serializers.ValidationError({"image": ["Use a JPG, PNG or WEBP image."]})
    return f


class PhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Photo
        fields = ["id", "image", "caption", "room", "sort_order"]


class LocalityField(serializers.SlugRelatedField):
    def __init__(self, **kw):
        super().__init__(slug_field="slug", queryset=Locality.objects.all(), **kw)

    def to_representation(self, obj):
        return {"slug": obj.slug, "name": obj.name}


class StrList(serializers.ListField):
    """Accepts a list or a comma-separated string."""

    child = serializers.CharField(max_length=60)

    def __init__(self, **kw):
        kw.setdefault("required", False)
        kw.setdefault("max_length", 30)
        super().__init__(**kw)

    def to_internal_value(self, data):
        if isinstance(data, str):
            data = [x.strip() for x in data.split(",") if x.strip()]
        return super().to_internal_value(data)


class ProviderMini(serializers.Serializer):
    slug = serializers.CharField()
    name = serializers.CharField(source="display_name")
    phone = serializers.CharField()
    verified = serializers.BooleanField(source="is_verified")
    category = serializers.CharField(source="category.code")
    category_name = serializers.CharField(source="category.name")
    logo = serializers.ImageField()


class ListedSerializer(serializers.ModelSerializer):
    photos = PhotoSerializer(many=True, read_only=True)
    provider = ProviderMini(read_only=True)
    distance_km = serializers.SerializerMethodField()

    BASE = ["id", "status", "photos", "provider", "created_at"]

    def get_distance_km(self, obj):
        d = getattr(obj, "distance", None)
        return round(d.km, 2) if d is not None else None

    def update(self, instance, validated):
        # A new exact pin wins; otherwise a locality change moves the point to the new locality's centre.
        relocate = "locality" in validated and validated["locality"] != getattr(instance, "locality", None) and not validated.get("location")
        if "location" in validated and validated["location"] is None:
            validated.pop("location")
            relocate = relocate or hasattr(instance, "locality")
        for k, v in validated.items():
            setattr(instance, k, v)
        instance.save(**({"relocate": True} if relocate else {}))
        return instance


class PinField(serializers.Field):
    """Exact map position: {"lat": .., "lng": ..} in, out the stored point (or the locality centre)."""

    def __init__(self, **kw):
        kw.setdefault("required", False)
        kw.setdefault("allow_null", True)
        super().__init__(source="location", **kw)

    def to_representation(self, p):
        return {"lat": round(p.y, 6), "lng": round(p.x, 6)} if p else None

    def to_internal_value(self, d):
        try:
            lat, lng = float(d["lat"]), float(d["lng"])
        except (TypeError, KeyError, ValueError):
            raise serializers.ValidationError("Give lat and lng.")
        if not (16.5 <= lat <= 18.5 and 77.5 <= lng <= 79.5):
            raise serializers.ValidationError("Pick a spot in or around Hyderabad.")
        return Point(lng, lat, srid=4326)


class LandSerializer(ListedSerializer):
    locality = LocalityField()
    pin = PinField()
    features = StrList()

    class Meta:
        model = Land
        fields = ListedSerializer.BASE + [
            "title", "land_type", "locality", "pin", "distance_km", "area_sqyd", "price", "facing", "road", "approvals",
            "features", "description", "featured",
        ]
        read_only_fields = ["featured"]

    def validate_price(self, v):
        if v < 10000:
            raise serializers.ValidationError("Enter the full price in rupees.")
        return v


class VariantSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=30)
    price = serializers.IntegerField(min_value=1)


class ProductSerializer(ListedSerializer):
    colours = StrList()
    variants = VariantSerializer(many=True, required=False)
    price = serializers.IntegerField(min_value=1, required=False)

    class Meta:
        model = Product
        fields = ListedSerializer.BASE + ["kind", "name", "brand", "finish", "unit", "variants", "colours", "price", "description", "in_stock"]

    def validate(self, data):
        variants = data.get("variants")
        if variants is not None:
            data["variants"] = [dict(v) for v in variants][:10]
            if data["variants"]:
                data["price"] = min(v["price"] for v in data["variants"])
        if not data.get("price") and not getattr(self.instance, "price", None):
            raise serializers.ValidationError({"price": ["Enter a price or at least one pack size with a price."]})
        return data


class UnitSerializer(serializers.ModelSerializer):
    class Meta:
        model = Unit
        fields = ["id", "tower", "floor", "unit_no", "bhk", "carpet_sqft", "built_up_sqft", "facing", "price", "status"]
        read_only_fields = ["tower", "floor", "unit_no"]


class PropertyListingSerializer(ListedSerializer):
    locality = LocalityField()
    pin = PinField()
    units = UnitSerializer(many=True, read_only=True)
    towers = serializers.IntegerField(min_value=1, max_value=12, required=False)
    amenities = StrList()
    floors = serializers.IntegerField(min_value=1, max_value=60)
    units_per_floor = serializers.IntegerField(min_value=1, max_value=20)
    bhk = serializers.IntegerField(min_value=1, max_value=6)

    class Meta:
        model = PropertyListing
        fields = ListedSerializer.BASE + [
            "title", "kind", "locality", "pin", "distance_km", "towers", "floors", "units_per_floor", "bhk", "built_up_sqft", "price_per_sqft",
            "possession", "amenities", "rera_no", "description", "units",
        ]

    def validate(self, d):
        t = d.get("towers", getattr(self.instance, "towers", 1))
        f = d.get("floors", getattr(self.instance, "floors", 1))
        u = d.get("units_per_floor", getattr(self.instance, "units_per_floor", 1))
        if t * f * u > 1500:
            raise serializers.ValidationError({"floors": ["Up to 1500 units per listing."]})
        return d


class PortfolioSerializer(ListedSerializer):
    locality = LocalityField()
    pin = PinField()
    bhk = serializers.IntegerField(min_value=1, max_value=6, required=False)
    quality = serializers.ChoiceField(["", "basic", "standard", "premium"], required=False, allow_blank=True)

    class Meta:
        model = PortfolioProject
        fields = ListedSerializer.BASE + ["title", "kind", "locality", "pin", "year", "area_sqft", "bhk", "actual_cost", "quality", "description"]

    def to_representation(self, obj):
        data = super().to_representation(obj)
        req = self.context.get("request")
        mine = req and req.user.is_authenticated and req.user.partner_provider == obj.provider
        if not mine:
            data.pop("actual_cost", None)  # private: only feeds the estimator
        return data
