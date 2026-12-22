from django.http import Http404
from django.conf import settings
from django.contrib.gis.db.models.functions import Distance
from django.utils import timezone
from django.contrib.gis.geos import Point
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role

from . import notify
from .models import Provider, ProviderCategory, ProviderDocument
from .serializers import (
    CategorySerializer,
    DocumentSerializer,
    ModerationSerializer,
    ProviderOwnerSerializer,
    ProviderPublicSerializer,
    missing_for_submit,
)

PARTNER_TYPES = {"developer", "interior", "shop", "land_seller", "worker", "organization"}


def point_from(params):
    try:
        lat, lng = float(params["lat"]), float(params["lng"])
    except (KeyError, ValueError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        raise ValidationError("lat/lng out of range.")
    return Point(lng, lat, srid=4326)


def my_provider(request):
    prov = request.user.partner_provider if request.user.is_authenticated else None
    if not prov:
        raise Http404("No partner profile.")
    return Provider.objects.select_related("category", "owner").get(pk=prov.pk)  # fresh copy, never a stale cached one


class IsPartner(permissions.BasePermission):
    message = "Only partner accounts have a provider profile."

    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.account_type in PARTNER_TYPES)


class IsModerator(permissions.BasePermission):
    def has_permission(self, request, view):
        u = request.user
        return bool(u.is_authenticated and (u.is_staff or u.roles.filter(code__in=[Role.MODERATOR, Role.ADMIN]).exists()))


class CategoryList(generics.ListAPIView):
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        qs = ProviderCategory.objects.select_related("parent")
        if self.request.query_params.get("group"):
            qs = qs.filter(group=self.request.query_params["group"])
        return qs


class ProviderList(generics.ListAPIView):
    """Approved providers. Filters: group, category (incl. children), locality, q, available, lat/lng → sorted by distance."""

    serializer_class = ProviderPublicSerializer

    def get_queryset(self):
        p = self.request.query_params
        qs = Provider.objects.public().select_related("category", "base_locality").prefetch_related("photos")
        if p.get("group"):
            qs = qs.filter(category__group=p["group"])
        else:
            qs = qs.exclude(category__group__in=["organization", "land"])
        if p.get("category"):
            qs = qs.filter(Q(category__code=p["category"]) | Q(category__parent__code=p["category"]))
        if p.get("locality"):
            qs = qs.filter(Q(base_locality__slug=p["locality"]) | Q(service_areas__slug=p["locality"])).distinct()
        if p.get("q"):
            qs = qs.filter(Q(display_name__icontains=p["q"]) | Q(bio__icontains=p["q"]))
        if p.get("available") == "1":
            qs = qs.filter(is_available=True)
        pt = point_from(p)
        if pt:
            qs = qs.annotate(distance=Distance("base_location", pt))
        ordering = p.get("ordering", "distance" if pt else "rating")
        if ordering == "distance" and pt:
            return qs.order_by("distance", "-rating_avg")
        return qs.order_by("-rating_avg", "display_name")


class ProviderDetail(generics.RetrieveAPIView):
    serializer_class = ProviderPublicSerializer

    def get_object(self):
        key = self.kwargs["key"]
        qs = Provider.objects.select_related("category", "base_locality")
        lookup = Q(slug=key)
        try:
            import uuid

            lookup |= Q(id=uuid.UUID(key))
        except ValueError:
            pass
        obj = get_object_or_404(qs, lookup)
        user = self.request.user
        if obj.status != Provider.Status.APPROVED and (not user.is_authenticated or user.partner_provider != obj):
            from django.http import Http404

            raise Http404
        return obj


class MyProvider(APIView):
    permission_classes = [IsPartner]

    def get(self, request):
        prov = request.user.partner_provider and Provider.objects.get(pk=request.user.partner_provider.pk)
        if not prov:
            return Response({"detail": "No provider profile yet."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ProviderOwnerSerializer(prov, context={"request": request}).data)

    def post(self, request):
        if request.user.partner_provider:
            return Response({"detail": "Profile already exists. Use PATCH."}, status=status.HTTP_400_BAD_REQUEST)
        s = ProviderOwnerSerializer(data=request.data, context={"request": request})
        s.is_valid(raise_exception=True)
        from .services import initial_status

        prov = s.save(owner=request.user, status=initial_status())
        return Response(ProviderOwnerSerializer(prov, context={"request": request}).data, status=status.HTTP_201_CREATED)

    def patch(self, request):
        prov = my_provider(request)
        s = ProviderOwnerSerializer(prov, data=request.data, partial=True, context={"request": request})
        s.is_valid(raise_exception=True)
        prov = s.save()
        return Response(ProviderOwnerSerializer(prov, context={"request": request}).data)


class SubmitForVerification(APIView):
    permission_classes = [IsPartner]

    def post(self, request):
        prov = my_provider(request)
        if settings.PROVIDER_AUTO_PUBLISH and prov.status == Provider.Status.APPROVED:
            # Already live: this asks the team for the verified badge.
            if prov.is_verified:
                return Response({"detail": "Your profile is already verified."}, status=status.HTTP_400_BAD_REQUEST)
            missing = missing_for_submit(prov)
            if missing:
                return Response({"detail": "Complete your profile before requesting verification.", "missing": missing}, status=status.HTTP_400_BAD_REQUEST)
            prov.submitted_at = timezone.now()
            prov.save(update_fields=["submitted_at", "updated_at"])
            return Response(ProviderOwnerSerializer(prov, context={"request": request}).data)
        if prov.status not in (Provider.Status.DRAFT, Provider.Status.REJECTED):
            return Response({"detail": f"Profile is already {prov.get_status_display().lower()}."}, status=status.HTTP_400_BAD_REQUEST)
        missing = missing_for_submit(prov)
        if missing:
            return Response({"detail": "Complete your profile before submitting.", "missing": missing}, status=status.HTTP_400_BAD_REQUEST)
        prov.mark(Provider.Status.PENDING)
        return Response(ProviderOwnerSerializer(prov, context={"request": request}).data)


class Availability(APIView):
    permission_classes = [IsPartner]

    def post(self, request):
        prov = my_provider(request)
        prov.is_available = bool(request.data.get("is_available"))
        prov.save(update_fields=["is_available", "updated_at"])
        return Response({"is_available": prov.is_available})


class MyDocuments(APIView):
    permission_classes = [IsPartner]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        prov = my_provider(request)
        if prov.documents.count() >= 10:
            return Response({"detail": "Up to 10 documents."}, status=status.HTTP_400_BAD_REQUEST)
        s = DocumentSerializer(data=request.data, context={"request": request})
        s.is_valid(raise_exception=True)
        s.save(provider=prov)
        return Response(s.data, status=status.HTTP_201_CREATED)


class MyDocumentDelete(APIView):
    permission_classes = [IsPartner]

    def delete(self, request, pk):
        doc = get_object_or_404(ProviderDocument, pk=pk, provider=my_provider(request))
        doc.file.delete(save=False)
        doc.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ModerationQueue(generics.ListAPIView):
    serializer_class = ModerationSerializer
    permission_classes = [IsModerator]

    def get_queryset(self):
        st = self.request.query_params.get("status", "to_verify")
        if st == "to_verify":
            flt = Q(status=Provider.Status.PENDING) | Q(status=Provider.Status.APPROVED, verified_at__isnull=True, submitted_at__isnull=False)
        elif st == "unverified":
            flt = Q(status=Provider.Status.APPROVED, verified_at__isnull=True)
        elif st == "approved":
            flt = Q(status=Provider.Status.APPROVED, verified_at__isnull=False)
        else:
            flt = Q(status=st)
        return Provider.objects.filter(flt).select_related("category", "base_locality", "owner").prefetch_related("documents").order_by("submitted_at", "created_at")


class Moderate(APIView):
    permission_classes = [IsModerator]

    def post(self, request, pk, action):
        prov = get_object_or_404(Provider, pk=pk)
        if action == "approve":
            prov.mark(Provider.Status.APPROVED, by=request.user)
            prov.documents.update(verified=True)
            notify.approved(prov)
        elif action == "reject":
            reason = (request.data.get("reason") or "").strip()
            if not reason:
                return Response({"detail": "Give a reason so the partner can fix it."}, status=status.HTTP_400_BAD_REQUEST)
            prov.mark(Provider.Status.REJECTED, by=request.user, reason=reason)
            notify.rejected(prov)
        elif action == "suspend":
            prov.mark(Provider.Status.SUSPENDED, by=request.user)
        else:
            return Response({"detail": "Unknown action."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(ModerationSerializer(prov, context={"request": request}).data)


class MyLogo(APIView):
    permission_classes = [IsPartner]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        from apps.listings.serializers import validate_image

        prov = my_provider(request)
        f = request.FILES.get("image")
        if not f:
            return Response({"image": ["Choose an image."]}, status=status.HTTP_400_BAD_REQUEST)
        validate_image(f)
        if prov.logo:
            prov.logo.delete(save=False)
        prov.logo = f
        prov.save(update_fields=["logo", "updated_at"])
        return Response(ProviderOwnerSerializer(prov, context={"request": request}).data)

    def delete(self, request):
        prov = my_provider(request)
        if prov.logo:
            prov.logo.delete(save=False)
            prov.save(update_fields=["logo", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class Team(APIView):
    """The partner's team. Everyone on it can manage the profile; only the owner adds or removes people."""

    permission_classes = [IsPartner]

    def rows(self, prov):
        owner = prov.owner
        out = [{"id": None, "name": owner.name, "email": owner.email, "role": "owner", "joined": owner.created_at, "active": True}]
        for m in prov.team.select_related("user"):
            out.append({"id": str(m.id), "name": m.user.name, "email": m.user.email, "role": m.role, "joined": m.created_at, "active": m.user.has_usable_password()})
        return out

    def get(self, request):
        prov = my_provider(request)
        return Response({"is_owner": prov.owner_id == request.user.id, "members": self.rows(prov)})

    def post(self, request):
        from django.conf import settings as dj
        from django.contrib.auth.tokens import default_token_generator
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode

        from apps.accounts.models import Role, User
        from apps.engagement import notify

        from .models import TeamMember

        prov = my_provider(request)
        if prov.owner_id != request.user.id:
            return Response({"detail": "Only the account owner can add people."}, status=status.HTTP_403_FORBIDDEN)
        email = (request.data.get("email") or "").strip().lower()
        name = (request.data.get("name") or "").strip()[:120]
        role = request.data.get("role") if request.data.get("role") in TeamMember.Role.values else TeamMember.Role.STAFF
        if "@" not in email or "." not in email.split("@")[-1]:
            return Response({"email": ["Enter a valid email."]}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email=email).exists():
            return Response({"email": ["This email already has a Nivaas account. Use a different email for the team member."]}, status=status.HTTP_400_BAD_REQUEST)
        if prov.team.count() >= 20:
            return Response({"detail": "Up to 20 team members."}, status=status.HTTP_400_BAD_REQUEST)
        u = User.objects.create_user(email=email, name=name)
        u.account_type = request.user.account_type
        u.save(update_fields=["account_type"])
        u.add_role(Role.PROVIDER)
        TeamMember.objects.create(provider=prov, user=u, role=role)
        link = f"/reset-password?uid={urlsafe_base64_encode(force_bytes(u.pk))}&token={default_token_generator.make_token(u)}&invite=1"
        notify.team_invite(u, prov, link)
        return Response({"members": self.rows(prov)}, status=status.HTTP_201_CREATED)


class TeamMemberRemove(APIView):
    permission_classes = [IsPartner]

    def delete(self, request, pk):
        prov = my_provider(request)
        if prov.owner_id != request.user.id:
            return Response({"detail": "Only the account owner can remove people."}, status=status.HTTP_403_FORBIDDEN)
        m = get_object_or_404(prov.team.select_related("user"), pk=pk)
        u = m.user
        m.delete()
        u.is_active = False
        u.save(update_fields=["is_active"])
        return Response(status=status.HTTP_204_NO_CONTENT)
