from django.conf import settings
from django.contrib.gis.db.models.functions import Distance
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.providers.models import Provider
from apps.providers.views import point_from

from .models import Unit, unit_price, Land, Photo, PortfolioProject, Product, PropertyListing
from .serializers import (
    UnitSerializer,
    LandSerializer,
    PhotoSerializer,
    PortfolioSerializer,
    ProductSerializer,
    PropertyListingSerializer,
    validate_image,
)


def save_photos(request, target):
    files = request.FILES.getlist("images") or request.FILES.getlist("image")
    if not files:
        return Response({"image": ["Choose at least one photo."]}, status=status.HTTP_400_BAD_REQUEST)
    existing = target.photos.count()
    if existing + len(files) > settings.PHOTOS_PER_ITEM:
        return Response({"image": [f"Up to {settings.PHOTOS_PER_ITEM} photos each."]}, status=status.HTTP_400_BAD_REQUEST)
    for f in files:
        validate_image(f)
    # Optional room names for walkthrough photos: one `rooms` value per image (same order), or one `room` for all.
    rooms = request.data.getlist("rooms") if hasattr(request.data, "getlist") else []
    one = (request.data.get("room") or "").strip()[:40]
    room_for = lambda i: (rooms[i].strip()[:40] if i < len(rooms) else one)
    created = [Photo.objects.create(target=target, image=f, room=room_for(i), sort_order=existing + i) for i, f in enumerate(files)]
    return Response(PhotoSerializer(created, many=True, context={"request": request}).data, status=status.HTTP_201_CREATED)


class PublicViewSet(viewsets.ReadOnlyModelViewSet):
    """Active items from public providers. Common filters: provider=<slug>, locality, q, lat/lng (nearest first)."""

    search_fields = ["title"]
    located = True

    def get_queryset(self):
        p = self.request.query_params
        qs = self.serializer_class.Meta.model.objects.public().select_related("provider__category", "provider__owner").prefetch_related("photos")
        if self.located:
            qs = qs.select_related("locality")
        if p.get("provider"):
            qs = qs.filter(provider__slug=p["provider"])
        if p.get("locality") and self.located:
            qs = qs.filter(locality__slug=p["locality"])
        if p.get("q"):
            cond = Q()
            for f in self.search_fields:
                cond |= Q(**{f"{f}__icontains": p["q"]})
            qs = qs.filter(cond)
        qs = self.filter_more(qs, p)
        pt = point_from(p) if self.located else None
        if pt:
            return qs.annotate(distance=Distance("location", pt)).order_by("distance", "-created_at")
        return qs.order_by("-created_at")

    def filter_more(self, qs, p):
        return qs


def int_or_none(v):
    try:
        return int(v)
    except (TypeError, ValueError):
        return None


class LandPublic(PublicViewSet):
    serializer_class = LandSerializer
    search_fields = ["title", "description", "locality__name"]

    def filter_more(self, qs, p):
        if p.get("type"):
            qs = qs.filter(land_type=p["type"])
        if int_or_none(p.get("min_price")) is not None:
            qs = qs.filter(price__gte=int(p["min_price"]))
        if int_or_none(p.get("max_price")) is not None:
            qs = qs.filter(price__lte=int(p["max_price"]))
        return qs


class ProductPublic(PublicViewSet):
    serializer_class = ProductSerializer
    search_fields = ["name", "brand"]
    located = False

    def filter_more(self, qs, p):
        if p.get("group") == "paint":
            qs = qs.filter(kind__in=Product.PAINT_KINDS)
        elif p.get("group") == "material":
            qs = qs.exclude(kind__in=Product.PAINT_KINDS + Product.INTERIOR_KINDS)
        elif p.get("group") == "interior":
            qs = qs.filter(kind__in=Product.INTERIOR_KINDS)
        if p.get("kind"):
            qs = qs.filter(kind__in=p["kind"].split(","))
        if p.get("shop_category"):
            qs = qs.filter(provider__category__code=p["shop_category"])
        return qs


class ListingPublic(PublicViewSet):
    serializer_class = PropertyListingSerializer
    search_fields = ["title", "locality__name"]

    def get_queryset(self):
        return super().get_queryset().prefetch_related("units")


class PortfolioPublic(PublicViewSet):
    serializer_class = PortfolioSerializer


class IsPartnerGroup(permissions.BasePermission):
    message = "Your account type can't manage these."

    def has_permission(self, request, view):
        u = request.user
        if not u.is_authenticated:
            return False
        if u.partner_provider is None:
            # A general user selling their own plot gets a personal land-seller profile on first save.
            return getattr(view, "allow_customers", False) and u.account_type in ("customer", "")
        return u.partner_provider.category.group in view.allowed_groups


class OwnedViewSet(viewsets.ModelViewSet):
    """CRUD on the signed-in partner's own items, plus photo upload/delete."""

    permission_classes = [IsPartnerGroup]
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    allowed_groups = ()
    max_items = 200

    def get_queryset(self):
        return self.serializer_class.Meta.model.objects.filter(provider=self.request.user.partner_provider).prefetch_related("photos") if self.request.user.partner_provider else self.serializer_class.Meta.model.objects.none().order_by("-created_at")

    def perform_create(self, serializer):
        prov = self.request.user.partner_provider or self.personal_provider()
        if self.get_queryset().count() >= self.max_items:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"detail": f"Up to {self.max_items} items."})
        serializer.save(provider=prov)

    def personal_provider(self):
        from apps.providers.services import create_personal_seller

        return create_personal_seller(self.request.user)

    def perform_destroy(self, instance):
        for ph in instance.photos.all():
            ph.image.delete(save=False)
        instance.photos.all().delete()
        instance.delete()

    @action(detail=True, methods=["post"], parser_classes=[MultiPartParser, FormParser])
    def photos(self, request, pk=None):
        return save_photos(request, self.get_object())


class MyLands(OwnedViewSet):
    serializer_class = LandSerializer
    allowed_groups = ("land", "developer")
    allow_customers = True


class MyProducts(OwnedViewSet):
    serializer_class = ProductSerializer
    allowed_groups = ("shop",)


class MyListings(OwnedViewSet):
    serializer_class = PropertyListingSerializer
    allowed_groups = ("developer",)
    STRUCTURE = ("towers", "floors", "units_per_floor", "bhk", "built_up_sqft", "price_per_sqft")

    def get_queryset(self):
        return super().get_queryset().prefetch_related("units")

    def perform_create(self, serializer):
        super().perform_create(serializer)
        Unit.generate(serializer.instance)

    def perform_update(self, serializer):
        before = {k: getattr(serializer.instance, k) for k in self.STRUCTURE}
        obj = serializer.save()
        changed = any(getattr(obj, k) != v for k, v in before.items())
        # Rebuild the grid only while the developer hasn't touched any unit (all still available at generated prices).
        if changed and not obj.units.exclude(status="available").exists() and not obj.units.filter(edited=True).exists():
            Unit.generate(obj)

    @action(detail=True, methods=["post"], url_path="units/regenerate")
    def regenerate(self, request, pk=None):
        obj = self.get_object()
        Unit.generate(obj)
        return Response(UnitSerializer(obj.units.all(), many=True).data)

    @action(detail=True, methods=["patch"], url_path=r"units/(?P<unit_id>[0-9a-f-]+)")
    def unit(self, request, pk=None, unit_id=None):
        u = get_object_or_404(Unit, pk=unit_id, listing=self.get_object())
        s = UnitSerializer(u, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save(edited=True)
        return Response(s.data)

    @action(detail=True, methods=["post"], url_path="units/bulk")
    def units_bulk(self, request, pk=None):
        obj = self.get_object()
        ids = request.data.get("ids") or []
        qs = obj.units.filter(pk__in=ids) if ids else obj.units.all()
        changes = {}
        if request.data.get("status") in Unit.Status.values:
            changes["status"] = request.data["status"]
        if request.data.get("facing"):
            changes["facing"] = str(request.data["facing"])[:10]
        if not changes and not request.data.get("price_per_sqft"):
            return Response({"detail": "Nothing to change."}, status=status.HTTP_400_BAD_REQUEST)
        if changes:
            qs.update(edited=True, **changes)
        if request.data.get("price_per_sqft"):
            try:
                rate = int(request.data["price_per_sqft"])
            except (TypeError, ValueError):
                return Response({"price_per_sqft": "A number"}, status=status.HTTP_400_BAD_REQUEST)
            for u in qs:
                u.price = unit_price(u.built_up_sqft, rate, u.floor)
                u.edited = True
                u.save(update_fields=["price", "edited", "updated_at"])
        return Response(UnitSerializer(obj.units.all(), many=True).data)


class MyPortfolio(OwnedViewSet):
    serializer_class = PortfolioSerializer
    allowed_groups = ("developer", "interior")


class MyGallery(APIView):
    """Photos on the partner's own profile."""

    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        prov = request.user.partner_provider if request.user.is_authenticated else None
        if not prov:
            return Response(status=status.HTTP_403_FORBIDDEN)
        return save_photos(request, prov)


class MyPhotoDelete(APIView):
    def delete(self, request, pk):
        if not request.user.is_authenticated:
            return Response(status=status.HTTP_401_UNAUTHORIZED)
        ph = get_object_or_404(Photo, pk=pk)
        mine = request.user.partner_provider
        if not mine or ph.provider() != mine:
            return Response(status=status.HTTP_404_NOT_FOUND)
        ph.image.delete(save=False)
        ph.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


MODERATED = {"lands": Land, "products": Product, "listings": PropertyListing, "portfolio": PortfolioProject}


class ListingModeration(APIView):
    """Admins: every partner listing (including hidden ones), with hide/restore."""

    def get_permissions(self):
        from apps.providers.views import IsModerator

        return [IsModerator()]

    def get(self, request):
        kind = request.query_params.get("kind", "lands")
        model = MODERATED.get(kind)
        if not model:
            return Response({"kind": "lands, products, listings or portfolio"}, status=status.HTTP_400_BAD_REQUEST)
        qs = model.objects.select_related("provider").prefetch_related("photos").order_by("-created_at")
        q = request.query_params.get("q")
        if q:
            name = "name" if model is Product else "title"
            qs = qs.filter(Q(**{f"{name}__icontains": q}) | Q(provider__display_name__icontains=q))
        if request.query_params.get("hidden") == "1":
            qs = qs.filter(admin_hidden=True)
        rows = []
        for o in qs[:100]:
            ph = o.photos.first()
            rows.append({
                "id": str(o.id), "kind": kind, "title": getattr(o, "title", None) or getattr(o, "name", ""), "provider": o.provider.display_name,
                "provider_slug": o.provider.slug, "status": o.status, "admin_hidden": o.admin_hidden, "photo": request.build_absolute_uri(ph.image.url) if ph else None,
                "photos": o.photos.count(), "created_at": o.created_at,
            })
        return Response({"results": rows})

    def post(self, request, kind, pk, act):
        model = MODERATED.get(kind)
        if not model or act not in ("hide", "restore"):
            return Response(status=status.HTTP_404_NOT_FOUND)
        o = get_object_or_404(model, pk=pk)
        o.admin_hidden = act == "hide"
        o.save(update_fields=["admin_hidden", "updated_at"])
        return Response({"id": str(o.id), "admin_hidden": o.admin_hidden})
