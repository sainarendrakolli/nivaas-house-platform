import secrets

from django.db import transaction
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.listings.models import Product
from apps.providers.models import Provider
from apps.providers.views import IsModerator

from . import notify
from .models import BuildProject, Message, Order, Proposal, Requirement, Review, SavedPlace, Thread, WishlistItem, visible_requirements
from .serializers import (
    BuildSerializer, MessageSerializer, OrderCreateSerializer, OrderSerializer, PlaceSerializer, ProposalSerializer,
    RequirementSerializer, ReviewSerializer, ThreadCreateSerializer, ThreadSerializer, WishlistSerializer,
)

Auth = permissions.IsAuthenticated


def mine_or_404(user, thread_id):
    prov = user.partner_provider
    flt = Q(customer=user) | (Q(provider=prov) if prov else Q(pk__in=[]))
    return get_object_or_404(Thread.objects.select_related("provider__category", "customer"), flt, pk=thread_id)


def is_partner_side(user, t):
    return user.partner_provider == t.provider and t.customer_id != user.id


# ---------- threads (enquiries, bookings, job requests) ----------

class Threads(generics.ListCreateAPIView):
    permission_classes = [Auth]
    serializer_class = ThreadSerializer
    throttle_scope = "threads"

    def get_throttles(self):
        return super().get_throttles() if self.request.method == "POST" else []

    def get_queryset(self):
        u, box = self.request.user, self.request.query_params.get("box", "")
        prov = u.partner_provider
        if box == "inbox":
            qs = Thread.objects.filter(provider=prov) if prov else Thread.objects.none()
        elif box == "sent":
            qs = Thread.objects.filter(customer=u)
        else:
            qs = Thread.objects.filter(Q(customer=u) | (Q(provider=prov) if prov else Q(pk__in=[])))
        if self.request.query_params.get("kind"):
            qs = qs.filter(kind=self.request.query_params["kind"])
        return qs.select_related("provider__category", "customer")

    def create(self, request, *args, **kwargs):
        s = ThreadCreateSerializer(data=request.data, context={"request": request})
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        body = d.pop("message")
        with transaction.atomic():
            t = Thread.objects.create(customer=request.user, provider_unread=1, **d)
            Message.objects.create(thread=t, sender=request.user, body=body)
        notify.new_thread(t, body)
        return Response(ThreadSerializer(t, context={"request": request}).data, status=status.HTTP_201_CREATED)


class ThreadDetail(APIView):
    permission_classes = [Auth]

    def get(self, request, pk):
        t = mine_or_404(request.user, pk)
        field = "provider_unread" if is_partner_side(request.user, t) else "customer_unread"
        if getattr(t, field):
            Thread.objects.filter(pk=t.pk).update(**{field: 0})
            setattr(t, field, 0)
        ctx = {"request": request}
        return Response({**ThreadSerializer(t, context=ctx).data, "messages": MessageSerializer(t.messages.all(), many=True, context=ctx).data})


class ThreadMessages(APIView):
    permission_classes = [Auth]
    throttle_scope = "messages"

    def post(self, request, pk):
        t = mine_or_404(request.user, pk)
        body = (request.data.get("body") or "").strip()
        if not body:
            raise ValidationError({"body": "Write a message."})
        if len(body) > 4000:
            raise ValidationError({"body": "Keep it under 4000 characters."})
        m = Message.objects.create(thread=t, sender=request.user, body=body)
        other = "customer_unread" if is_partner_side(request.user, t) else "provider_unread"
        Thread.objects.filter(pk=t.pk).update(last_message_at=timezone.now(), **{other: F(other) + 1})
        notify.new_message(t, m)
        return Response(MessageSerializer(m, context={"request": request}).data, status=status.HTTP_201_CREATED)


class ThreadStatus(APIView):
    """Partner: accepted / declined / done.  Customer: cancelled."""

    permission_classes = [Auth]

    def post(self, request, pk):
        t = mine_or_404(request.user, pk)
        new = request.data.get("status")
        allowed = {"accepted", "declined", "done", "open"} if is_partner_side(request.user, t) else {"cancelled"}
        if new not in allowed:
            raise ValidationError({"status": f"Choose one of: {', '.join(sorted(allowed))}."})
        t.status = new
        t.save(update_fields=["status", "updated_at"])
        if is_partner_side(request.user, t):
            notify.thread_status(t)
        return Response(ThreadSerializer(t, context={"request": request}).data)


class Unread(APIView):
    permission_classes = [Auth]

    def get(self, request):
        u, prov = request.user, request.user.partner_provider
        mine = sum(Thread.objects.filter(customer=u).values_list("customer_unread", flat=True))
        inbox = sum(Thread.objects.filter(provider=prov).values_list("provider_unread", flat=True)) if prov else 0
        orders = Order.objects.filter(provider=prov, status="placed").count() if prov else 0
        return Response({"messages": mine, "inbox": inbox, "new_orders": orders})


# ---------- wishlist, places, build project ----------

class Wishlist(generics.ListCreateAPIView):
    permission_classes = [Auth]
    serializer_class = WishlistSerializer
    pagination_class = None

    def get_queryset(self):
        return self.request.user.wishlist.all()

    def create(self, request, *args, **kwargs):
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        if request.user.wishlist.count() >= 300:
            raise ValidationError({"detail": "Wishlist is full (300 items)."})
        obj, _ = WishlistItem.objects.get_or_create(user=request.user, **s.validated_data)
        return Response(self.get_serializer(obj).data, status=status.HTTP_201_CREATED)


class WishlistRemove(APIView):
    permission_classes = [Auth]

    def delete(self, request, item_type, item_id):
        request.user.wishlist.filter(item_type=item_type, item_id=item_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class Places(generics.ListCreateAPIView):
    permission_classes = [Auth]
    serializer_class = PlaceSerializer
    pagination_class = None

    def get_queryset(self):
        return self.request.user.places.all()

    def perform_create(self, s):
        if self.request.user.places.count() >= 10:
            raise ValidationError({"detail": "Up to 10 places."})
        s.save(user=self.request.user)


class PlaceRemove(APIView):
    permission_classes = [Auth]

    def delete(self, request, pk):
        request.user.places.filter(pk=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class MyBuild(APIView):
    permission_classes = [Auth]

    def get_obj(self, request):
        return BuildProject.objects.select_related("land__locality", "developer", "locality").get_or_create(user=request.user)[0]

    def get(self, request):
        return Response(BuildSerializer(self.get_obj(request)).data)

    def patch(self, request):
        s = BuildSerializer(self.get_obj(request), data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        return Response(BuildSerializer(s.save()).data)


# ---------- orders ----------

def order_number():
    return secrets.token_hex(3).upper() + str(timezone.now().second).zfill(2)


class Orders(generics.ListCreateAPIView):
    """GET: my orders as a customer.  POST: checkout a cart; one order per shop, prices from the database."""

    permission_classes = [Auth]
    serializer_class = OrderSerializer
    throttle_scope = "orders"

    def get_throttles(self):
        return super().get_throttles() if self.request.method == "POST" else []

    def get_queryset(self):
        return Order.objects.filter(customer=self.request.user).select_related("provider__category")

    def create(self, request, *args, **kwargs):
        s = OrderCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        products = {p.id: p for p in Product.objects.public().filter(pk__in=[x["product"] for x in d["items"]]).select_related("provider")}
        by_shop = {}
        for line in d["items"]:
            p = products.get(line["product"])
            if not p:
                raise ValidationError({"items": "One of the products is no longer available. Remove it and try again."})
            if not p.in_stock:
                raise ValidationError({"items": f"{p.name} is out of stock."})
            if p.provider == request.user.partner_provider:
                raise ValidationError({"items": "You can't order from your own shop."})
            variants = p.variants or []
            v = next((x for x in variants if x.get("label") == line.get("variant")), None) or (variants[0] if variants else None)
            price = int(v["price"]) if v else int(p.price)
            by_shop.setdefault(p.provider, []).append(
                {"product": str(p.id), "name": p.name, "brand": p.brand, "variant": v["label"] if v else (p.unit or ""), "colour": line.get("colour", ""), "qty": line["qty"], "price": price, "total": price * line["qty"]}
            )
        orders = []
        with transaction.atomic():
            for shop, items in by_shop.items():
                orders.append(
                    Order.objects.create(number=order_number(), customer=request.user, provider=shop, items=items, subtotal=sum(i["total"] for i in items), address=d["address"], phone=d["phone"], note=d.get("note", ""))
                )
        for o in orders:
            notify.order_placed(o)
        return Response(OrderSerializer(orders, many=True).data, status=status.HTTP_201_CREATED)


class ShopOrders(generics.ListAPIView):
    permission_classes = [Auth]
    serializer_class = OrderSerializer

    def get_queryset(self):
        prov = self.request.user.partner_provider
        qs = Order.objects.filter(provider=prov) if prov else Order.objects.none()
        if self.request.query_params.get("status"):
            qs = qs.filter(status=self.request.query_params["status"])
        return qs.select_related("provider__category", "customer")


class OrderStatus(APIView):
    permission_classes = [Auth]
    FLOW = {"placed": {"confirmed", "cancelled"}, "confirmed": {"dispatched", "cancelled"}, "dispatched": {"delivered"}}

    def post(self, request, pk):
        o = get_object_or_404(Order, pk=pk)
        new = request.data.get("status")
        if o.provider == request.user.partner_provider:
            ok = new in self.FLOW.get(o.status, set())
        elif o.customer_id == request.user.id:
            ok = new == "cancelled" and o.status == "placed"
        else:
            raise PermissionDenied()
        if not ok:
            raise ValidationError({"status": f"Can't change a {o.get_status_display().lower()} order to {new}."})
        o.status = new
        o.save(update_fields=["status", "updated_at"])
        notify.order_status(o)
        return Response(OrderSerializer(o).data)


# ---------- reviews ----------

class ProviderReviews(generics.ListCreateAPIView):
    serializer_class = ReviewSerializer
    throttle_scope = "reviews"

    def get_throttles(self):
        return super().get_throttles() if self.request.method == "POST" else []

    def provider(self):
        return get_object_or_404(Provider.objects.public(), slug=self.kwargs["slug"])

    def get_queryset(self):
        return Review.objects.filter(provider__slug=self.kwargs["slug"], status="published").select_related("author")

    def list(self, request, *args, **kwargs):
        resp = super().list(request, *args, **kwargs)
        p = self.provider()
        u = request.user
        resp.data["can_review"] = Review.can_review(u, p)
        resp.data["my_review"] = ReviewSerializer(Review.objects.filter(provider=p, author=u).first()).data if u.is_authenticated and Review.objects.filter(provider=p, author=u).exists() else None
        return resp

    def create(self, request, *args, **kwargs):
        if not request.user.is_authenticated:
            raise PermissionDenied("Log in to write a review.")
        p = self.provider()
        if not Review.can_review(request.user, p):
            raise PermissionDenied("You can review a partner after you've sent them an enquiry, booking or order.")
        s = self.get_serializer(data=request.data)
        s.is_valid(raise_exception=True)
        r, _ = Review.objects.update_or_create(provider=p, author=request.user, defaults={**s.validated_data, "status": "published"})
        Review.refresh_rating(p)
        return Response(ReviewSerializer(r).data, status=status.HTTP_201_CREATED)


class ReviewModeration(generics.ListAPIView):
    permission_classes = [IsModerator]
    serializer_class = ReviewSerializer

    def get_queryset(self):
        return Review.objects.select_related("author", "provider")

    def list(self, request, *args, **kwargs):
        resp = super().list(request, *args, **kwargs)
        by_id = {str(r.id): r for r in self.get_queryset().filter(pk__in=[x["id"] for x in resp.data["results"]])}
        for x in resp.data["results"]:
            x["provider"] = by_id[str(x["id"])].provider.display_name
        return resp

    def post(self, request):
        r = get_object_or_404(Review, pk=request.data.get("id"))
        r.status = "hidden" if request.data.get("action") == "hide" else "published"
        r.save(update_fields=["status", "updated_at"])
        Review.refresh_rating(r.provider)
        return Response(ReviewSerializer(r).data)


# ---------- requirements and proposals ----------

class IsRequirementOwnerType(permissions.BasePermission):
    message = "Organizations and developers can post requirements."

    def has_permission(self, request, view):
        p = request.user.is_authenticated and request.user.partner_provider
        return bool(p and p.category.group in ("organization", "developer"))


class MyRequirements(generics.ListCreateAPIView):
    permission_classes = [IsRequirementOwnerType]
    serializer_class = RequirementSerializer

    def get_queryset(self):
        return Requirement.objects.filter(owner=self.request.user.partner_provider).select_related("locality", "owner__category")

    def perform_create(self, s):
        s.save(owner=self.request.user.partner_provider)


class MyRequirement(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsRequirementOwnerType]
    serializer_class = RequirementSerializer

    def get_queryset(self):
        return Requirement.objects.filter(owner=self.request.user.partner_provider)


class RequirementProposals(generics.ListAPIView):
    permission_classes = [IsRequirementOwnerType]
    serializer_class = ProposalSerializer
    pagination_class = None

    def get_queryset(self):
        r = get_object_or_404(Requirement, pk=self.kwargs["pk"], owner=self.request.user.partner_provider)
        return r.proposals.select_related("provider__category", "requirement")


class ProposalStatus(APIView):
    permission_classes = [IsRequirementOwnerType]

    def post(self, request, pk):
        p = get_object_or_404(Proposal, pk=pk, requirement__owner=request.user.partner_provider)
        new = request.data.get("status")
        if new not in ("shortlisted", "declined", "sent"):
            raise ValidationError({"status": "shortlisted, declined or sent"})
        p.status = new
        p.save(update_fields=["status", "updated_at"])
        if new != "sent":
            notify.proposal_status(p)
        return Response(ProposalSerializer(p).data)


class Opportunities(generics.ListAPIView):
    """Open requirements other partners posted; `matches` marks the ones that fit this partner."""

    permission_classes = [Auth]
    serializer_class = RequirementSerializer

    def get_queryset(self):
        me = self.request.user.partner_provider
        if not me:
            return Requirement.objects.none()
        qs = visible_requirements(me).select_related("locality", "owner__category")
        if self.request.query_params.get("matching") == "1":
            ids = [r.id for r in qs if r.matches(me)]
            qs = qs.filter(pk__in=ids)
        return qs


class SendProposal(APIView):
    permission_classes = [Auth]
    throttle_scope = "proposals"

    def post(self, request, pk):
        me = request.user.partner_provider
        if not me:
            raise PermissionDenied("Partner accounts send proposals.")
        r = get_object_or_404(visible_requirements(me), pk=pk)
        s = ProposalSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        p, created = Proposal.objects.update_or_create(requirement=r, provider=me, defaults={**s.validated_data, "status": "sent"})
        if created:
            notify.new_proposal(p)
        return Response(ProposalSerializer(p).data, status=status.HTTP_201_CREATED)


class MyProposals(generics.ListAPIView):
    permission_classes = [Auth]
    serializer_class = ProposalSerializer
    pagination_class = None

    def get_queryset(self):
        return Proposal.objects.filter(provider=self.request.user.partner_provider).select_related("requirement", "provider__category")
