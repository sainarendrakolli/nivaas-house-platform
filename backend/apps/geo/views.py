from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.geos import Point
from django.contrib.gis.measure import D
from rest_framework import generics
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import City, Locality
from .serializers import CitySerializer, LocalitySerializer

RESOLVE_RADIUS_KM = 20


def parse_point(params):
    try:
        lat, lng = float(params["lat"]), float(params["lng"])
    except (KeyError, ValueError):
        raise ValidationError("lat and lng are required numbers.")
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        raise ValidationError("lat/lng out of range.")
    return Point(lng, lat, srid=4326)


class CityList(generics.ListAPIView):
    serializer_class = CitySerializer
    pagination_class = None

    def get_queryset(self):
        qs = City.objects.all()
        if self.request.query_params.get("live") == "1":
            qs = qs.filter(is_live=True)
        return qs


class LocalityList(generics.ListAPIView):
    serializer_class = LocalitySerializer
    pagination_class = None

    def get_queryset(self):
        p = self.request.query_params
        qs = Locality.objects.select_related("city")
        if p.get("city"):
            qs = qs.filter(city__slug=p["city"])
        if p.get("q"):
            qs = qs.filter(name__icontains=p["q"])
        if "lat" in p and "lng" in p:
            qs = qs.annotate(distance=Distance("centre", parse_point(p))).order_by("distance")
        return qs


class ResolveLocality(APIView):
    """Nearest locality to a lat/lng, within RESOLVE_RADIUS_KM."""

    def get(self, request):
        pt = parse_point(request.query_params)
        loc = (
            Locality.objects.select_related("city")
            .filter(centre__dwithin=(pt, D(km=RESOLVE_RADIUS_KM)))
            .annotate(distance=Distance("centre", pt))
            .order_by("distance")
            .first()
        )
        if not loc:
            raise NotFound("We are not live in your area yet.")
        return Response(LocalitySerializer(loc).data)
