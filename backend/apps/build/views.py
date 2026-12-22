from datetime import date, timedelta
from statistics import median

from django.contrib.auth import get_user_model
from django.db.models import Count
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.geo.models import Locality
from apps.providers.views import IsModerator

from .models import BuildStep, MaterialPrice


class StepSerializer(serializers.ModelSerializer):
    class Meta:
        model = BuildStep
        fields = ["code", "label", "enabled", "soon", "sort_order"]


class BuildSteps(APIView):
    """GET: the Build sidebar (enabled steps for everyone, all for admins).  PUT (admins): save the whole list."""

    def get_permissions(self):
        return [IsModerator()] if self.request.method == "PUT" else []

    def get(self, request):
        qs = BuildStep.objects.all()
        if request.query_params.get("all") != "1":
            qs = qs.filter(enabled=True)
        return Response(StepSerializer(qs, many=True).data)

    def put(self, request):
        rows = request.data if isinstance(request.data, list) else []
        for i, r in enumerate(rows):
            BuildStep.objects.filter(code=r.get("code")).update(
                label=str(r.get("label", ""))[:40] or BuildStep.objects.get(code=r["code"]).label,
                enabled=bool(r.get("enabled", True)) or r.get("code") == "overview",
                soon=bool(r.get("soon", False)),
                sort_order=i,
            )
        return Response(StepSerializer(BuildStep.objects.all(), many=True).data)


def latest_prices(locality=None):
    """Latest price per material: the locality's own row if newer data exists for it, else the city-wide one."""
    out = {}
    for code, label in MaterialPrice.Material.choices:
        rows = MaterialPrice.objects.filter(material=code)
        local = rows.filter(locality=locality).first() if locality else None
        city = rows.filter(locality__isnull=True).first()
        row = local or city
        if row:
            out[code] = {"label": label, "unit": row.unit, "price": float(row.price), "date": row.effective_date, "scope": "locality" if local else "city"}
    return out


class Prices(APIView):
    def get(self, request):
        loc = Locality.objects.filter(slug=request.query_params.get("locality")).first()
        return Response({"locality": loc.slug if loc else None, "prices": latest_prices(loc)})


class PriceAdmin(APIView):
    """Admins: price history and adding new rows (a new row with today's date becomes the current price)."""

    permission_classes = [IsModerator]

    def get(self, request):
        rows = MaterialPrice.objects.select_related("locality")[:300]
        return Response([
            {"id": str(r.id), "material": r.material, "label": r.get_material_display(), "unit": r.unit, "price": float(r.price), "locality": r.locality.slug if r.locality else None,
             "locality_name": r.locality.name if r.locality else "Whole city", "effective_date": r.effective_date, "source": r.source}
            for r in rows
        ])

    def post(self, request):
        rows = request.data if isinstance(request.data, list) else [request.data]
        made = []
        for r in rows:
            if r.get("material") not in MaterialPrice.Material.values:
                return Response({"material": f"Unknown material {r.get('material')!r}"}, status=status.HTTP_400_BAD_REQUEST)
            try:
                price = float(r["price"])
                assert 0 < price < 1e7
            except (KeyError, TypeError, ValueError, AssertionError):
                return Response({"price": "Enter a positive price."}, status=status.HTTP_400_BAD_REQUEST)
            loc = Locality.objects.filter(slug=r.get("locality")).first() if r.get("locality") else None
            made.append(MaterialPrice.objects.create(material=r["material"], locality=loc, price=price, effective_date=r.get("effective_date") or date.today(), source="admin"))
        return Response({"created": len(made)}, status=status.HTTP_201_CREATED)


class Calibration(APIView):
    """What finished homes really cost per sq ft (from partners' private actual costs). Used to correct the estimate."""

    def get(self, request):
        from apps.listings.models import PortfolioProject

        since = timezone.now().year - 6
        qs = PortfolioProject.objects.filter(actual_cost__isnull=False, area_sqft__gte=300).filter(year__gte=since) | PortfolioProject.objects.filter(
            actual_cost__isnull=False, area_sqft__gte=300, year__isnull=True
        )
        q = request.query_params.get("quality")
        if q in ("basic", "standard", "premium"):
            qs = qs.filter(quality__in=[q, ""])
        rates_local, rates_city = [], []
        loc = request.query_params.get("locality")
        for p in qs.select_related("locality"):
            r = p.actual_cost / p.area_sqft
            if 300 <= r <= 15000:
                rates_city.append(r)
                if loc and p.locality.slug == loc:
                    rates_local.append(r)
        rates, scope = (rates_local, "locality") if len(rates_local) >= 3 else (rates_city, "city")
        if not rates:
            return Response({"per_sqft": None, "n": 0, "scope": None})
        return Response({"per_sqft": round(median(rates)), "n": len(rates), "scope": scope})


class Metrics(APIView):
    permission_classes = [IsModerator]

    def get(self, request):
        from apps.assistant.models import ChatLog
        from apps.engagement.models import Order, Proposal, Requirement, Review, Thread
        from apps.listings.models import Land, PortfolioProject, Product, PropertyListing
        from apps.providers.models import Provider

        User = get_user_model()
        week = timezone.now() - timedelta(days=7)
        return Response({
            "users": dict(User.objects.values_list("account_type").annotate(n=Count("id"))),
            "users_week": User.objects.filter(created_at__gte=week).count(),
            "partners": dict(Provider.objects.values_list("status").annotate(n=Count("id"))),
            "verified": Provider.objects.filter(verified_at__isnull=False, status="approved").count(),
            "listings": {"lands": Land.objects.count(), "homes": PropertyListing.objects.count(), "products": Product.objects.count(), "works": PortfolioProject.objects.count()},
            "threads": Thread.objects.count(),
            "threads_week": Thread.objects.filter(created_at__gte=week).count(),
            "orders": Order.objects.count(),
            "orders_week": Order.objects.filter(created_at__gte=week).count(),
            "reviews": Review.objects.count(),
            "requirements": Requirement.objects.filter(status="open").count(),
            "proposals": Proposal.objects.count(),
            "assistant_week": ChatLog.objects.filter(created_at__gte=week).count(),
        })
