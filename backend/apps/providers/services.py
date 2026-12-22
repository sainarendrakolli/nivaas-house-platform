from django.conf import settings

from apps.geo.models import Locality

from .models import Provider, ProviderCategory

GROUP_FOR_ACCOUNT = {
    "developer": "developer",
    "interior": "interior",
    "shop": "shop",
    "land_seller": "land",
    "worker": "worker",
    "organization": "organization",
}


def leaf_categories(group):
    cats = ProviderCategory.objects.filter(group=group).prefetch_related("children")
    return [c for c in cats if not c.children.all()]


def resolve_category(group, code=None):
    leaves = leaf_categories(group)
    if code:
        for c in leaves:
            if c.code == code:
                return c
    return leaves[0] if leaves else None


def initial_status():
    return Provider.Status.APPROVED if settings.PROVIDER_AUTO_PUBLISH else Provider.Status.DRAFT


def create_provider_for(user, business_name, category=None, locality=None):
    group = GROUP_FOR_ACCOUNT[user.account_type]
    cat = resolve_category(group, category)
    loc = Locality.objects.filter(slug=locality).first() if locality else None
    return Provider.objects.create(
        owner=user,
        category=cat,
        display_name=business_name.strip()[:120] or user.email.split("@")[0],
        phone=user.phone,
        base_locality=loc,
        base_location=loc.centre if loc else None,
        status=initial_status(),
    )


def create_personal_seller(user):
    """A general user listing their own plot: a personal land-seller profile, live right away."""
    prov = Provider.objects.create(
        owner=user,
        category=resolve_category("land", "land-seller"),
        display_name=(user.name or user.email.split("@")[0])[:120],
        phone=user.phone,
        attributes={"seller_kind": "Owner", "individual": True},
        status=Provider.Status.APPROVED,
    )
    user._partner_provider = prov
    return prov
