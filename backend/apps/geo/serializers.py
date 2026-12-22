from rest_framework import serializers

from .models import City, Locality


def latlng(point):
    return {"lat": point.y, "lng": point.x} if point else None


class CitySerializer(serializers.ModelSerializer):
    centre = serializers.SerializerMethodField()

    class Meta:
        model = City
        fields = ["id", "name", "slug", "state", "centre", "is_live"]

    def get_centre(self, obj):
        return latlng(obj.centre)


class LocalitySerializer(serializers.ModelSerializer):
    centre = serializers.SerializerMethodField()
    city = serializers.SlugRelatedField(slug_field="slug", read_only=True)
    distance_km = serializers.SerializerMethodField()

    class Meta:
        model = Locality
        fields = ["id", "name", "slug", "city", "pincode", "centre", "distance_km"]

    def get_centre(self, obj):
        return latlng(obj.centre)

    def get_distance_km(self, obj):
        d = getattr(obj, "distance", None)
        return round(d.km, 2) if d is not None else None
