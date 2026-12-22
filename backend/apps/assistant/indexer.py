"""Turns help articles and live partner data into searchable chunks (Postgres full-text search).

Every chunk is plain text the model can quote, with a site URL so answers link to the real page.
Signals keep the index fresh as partners edit; `python manage.py index_knowledge` rebuilds it all.
"""

import re
from pathlib import Path

from django.conf import settings
from django.contrib.postgres.search import SearchVector
from django.db.models import Value
from django.utils.text import slugify

from .models import Chunk, KnowledgeDoc

KNOWLEDGE_DIR = Path(__file__).parent / "knowledge"


def inr(v):
    if v is None:
        return ""
    v = float(v)
    if v >= 1e7:
        return f"₹{v / 1e7:.2f} Cr".replace(".00 ", " ")
    if v >= 1e5:
        return f"₹{v / 1e5:.1f} L".replace(".0 ", " ")
    return f"₹{v:,.0f}"


def join(*parts):
    return " ".join(p.strip() for p in parts if p and str(p).strip())


def put(source, source_id, *, title, text, url="", kind="", locality="", price=None, audience="all"):
    c, _ = Chunk.objects.update_or_create(
        source=source, source_id=str(source_id),
        defaults={"title": title[:240], "text": text[:4000], "url": url[:240], "kind": kind[:30], "locality": (locality or "")[:80], "price": price, "audience": audience},
    )
    Chunk.objects.filter(pk=c.pk).update(
        search=SearchVector(Value(c.title), weight="A", config="english") + SearchVector(Value(c.kind + " " + c.locality), weight="B", config="english") + SearchVector(Value(c.text), weight="C", config="english")
    )
    return c


def drop(source, source_id):
    Chunk.objects.filter(source=source, source_id=str(source_id)).delete()


# ---------- help articles ----------

def load_knowledge_files():
    """Each `## Heading` section of knowledge/*.md becomes one article. Front line `audience: partner` sets the audience."""
    seen = []
    for f in sorted(KNOWLEDGE_DIR.glob("*.md")):
        raw = f.read_text(encoding="utf-8").replace("{support_email}", settings.SUPPORT_EMAIL)
        audience = "all"
        m = re.match(r"audience:\s*(\w+)\s*\n", raw)
        if m:
            audience, raw = m.group(1), raw[m.end():]
        for sec in re.split(r"(?m)^## ", raw)[1:]:
            title, _, body = sec.partition("\n")
            url = ""
            um = re.search(r"(?m)^Page:\s*(\S+)\s*$", body)
            if um:
                url, body = um.group(1), body[: um.start()] + body[um.end():]
            slug = slugify(f"{f.stem}-{title}")[:120]
            KnowledgeDoc.objects.update_or_create(slug=slug, defaults={"title": title.strip(), "body": body.strip(), "audience": audience, "url": url, "from_file": True, "active": True})
            seen.append(slug)
    KnowledgeDoc.objects.filter(from_file=True).exclude(slug__in=seen).delete()


def index_doc(d):
    if not d.active:
        return drop("doc", d.id)
    put("doc", d.id, title=d.title, text=d.body, url=d.url, kind="help", audience=d.audience)


# ---------- partners and listings ----------

PROVIDER_PAGES = {"developer": "/dashboard/developers/{slug}", "interior": "/dashboard/interiors/{slug}", "worker": "/dashboard/workers", "land": "/dashboard/lands"}


def provider_url(p):
    g = p.category.group
    if g == "shop":
        code = p.category.code
        return "/dashboard/paints" if "paint" in code else "/dashboard/interiors" if "furniture" in code else "/dashboard/materials"
    return PROVIDER_PAGES.get(g, "/dashboard").format(slug=p.slug)


def index_provider(p):
    from apps.providers.models import Provider

    if p.status != Provider.Status.APPROVED or not p.owner.is_active or p.category.group == "organization":
        return drop("provider", p.id)
    a = p.attributes or {}
    loc = p.base_locality.name if p.base_locality else ""
    extras = [f"{k.replace('_', ' ')}: {', '.join(map(str, v)) if isinstance(v, list) else v}" for k, v in a.items() if v not in ("", None, [], False, True)]
    text = join(
        f"{p.display_name} is a {p.category.name.lower()} on Nivaas" + (f", based in {loc}, Hyderabad." if loc else ", Hyderabad."),
        p.bio,
        f"{p.years_experience} years of experience." if p.years_experience else "",
        f"Rated {p.rating_avg}/5 from {p.rating_count} reviews." if p.rating_count else "No reviews yet.",
        "Verified by Nivaas." if p.is_verified else "Not yet verified by Nivaas.",
        "Currently available for work." if p.category.group == "worker" and p.is_available else "",
        f"Phone: {p.phone}." if p.phone else "",
        "; ".join(extras),
    )
    put("provider", p.id, title=f"{p.display_name} ({p.category.name})", text=text, url=provider_url(p), kind=p.category.group, locality=loc)


def index_land(l):
    if l.status != "active" or l.admin_hidden or l.provider.status != "approved":
        return drop("land", l.id)
    text = join(
        f"Plot for sale: {l.title}. {l.land_type} land, {l.area_sqyd} sq yd in {l.locality.name}, Hyderabad.",
        f"Price {inr(l.price)} (about {inr(l.price / max(l.area_sqyd, 1))} per sq yd).",
        f"{l.facing} facing." if l.facing else "", f"On a {l.road}." if l.road else "", f"Approvals: {l.approvals}." if l.approvals else "",
        f"Features: {', '.join(l.features)}." if l.features else "", l.description, f"Seller: {l.provider.display_name}.",
    )
    put("land", l.id, title=f"Plot: {l.title} ({l.area_sqyd} sq yd, {l.locality.name})", text=text, url=f"/dashboard/lands#{l.id}", kind=f"land {l.land_type}", locality=l.locality.name, price=l.price)


def index_listing(h):
    if h.status != "active" or h.admin_hidden or h.provider.status != "approved":
        return drop("listing", h.id)
    units = list(h.units.all())
    avail = [u for u in units if u.status == "available"]
    prices = [u.price for u in (avail or units)] or [h.built_up_sqft * h.price_per_sqft]
    bhks = sorted({u.bhk for u in units} or {h.bhk})
    text = join(
        f"Home for sale: {h.title}, {h.get_kind_display().lower()} in {h.locality.name}, Hyderabad, by {h.provider.display_name}.",
        f"{'/'.join(map(str, bhks))} BHK, about {h.built_up_sqft} sq ft built-up, ₹{h.price_per_sqft:,} per sq ft.",
        f"Prices from {inr(min(prices))} to {inr(max(prices))}." if len(set(prices)) > 1 else f"Price about {inr(prices[0])}.",
        f"{len(avail)} of {len(units)} units available." if units else "",
        f"{h.towers} tower(s), {h.floors} floors." if h.kind == "Apartment" else "",
        f"Possession: {h.possession}." if h.possession else "", f"RERA: {h.rera_no}." if h.rera_no else "No RERA number listed.",
        f"Amenities: {', '.join(h.amenities)}." if h.amenities else "", h.description,
        "Has a room-by-room photo walkthrough." if h.photos.exclude(room="").exists() else "",
    )
    put("listing", h.id, title=f"{h.title} ({h.get_kind_display()}, {h.locality.name})", text=text, url=f"/dashboard/homes/{h.id}", kind=f"home {h.kind} flat", locality=h.locality.name, price=min(prices))


def index_product(p):
    if p.status != "active" or p.admin_hidden or p.provider.status != "approved":
        return drop("product", p.id)
    group = "paint" if p.kind in ("paint", "primer") else "interior" if p.kind in ("furniture", "lighting", "decor") else "material"
    url = {"paint": "/dashboard/paints", "interior": "/dashboard/interiors", "material": "/dashboard/materials"}[group]
    sizes = ", ".join(f"{v['label']} {inr(v['price'])}" for v in (p.variants or [])) or f"{inr(p.price)}{' per ' + p.unit if p.unit else ''}"
    loc = p.provider.base_locality.name if p.provider.base_locality else ""
    text = join(
        f"{p.name}{' by ' + p.brand if p.brand else ''}: {p.get_kind_display().lower()} sold by {p.provider.display_name}{' in ' + loc if loc else ''}.",
        f"Prices: {sizes}.", f"Finish: {p.finish}." if p.finish else "", f"Colours: {', '.join(p.colours)}." if p.colours else "",
        "In stock." if p.in_stock else "Out of stock.", p.description,
    )
    put("product", p.id, title=f"{p.name} ({p.provider.display_name})", text=text, url=url, kind=f"{group} {p.kind}", locality=loc, price=p.price)


def index_portfolio(w):
    if w.status != "active" or w.admin_hidden or w.provider.status != "approved":
        return drop("portfolio", w.id)
    rooms = list(dict.fromkeys(w.photos.exclude(room="").values_list("room", flat=True)))
    text = join(
        f"Past work by {w.provider.display_name} ({w.provider.category.name.lower()}): {w.title}, {w.kind.lower()} in {w.locality.name}"
        + (f", completed {w.year}" if w.year else "") + ".",
        f"{w.area_sqft} sq ft." if w.area_sqft else "", f"{w.bhk} BHK." if w.bhk else "", w.description,
        f"Walk through {len(rooms)} rooms: {', '.join(rooms)}." if rooms else "",
    )
    put("portfolio", w.id, title=f"{w.title} by {w.provider.display_name}", text=text, url=provider_url(w.provider), kind=f"portfolio {w.provider.category.group}", locality=w.locality.name)


def index_prices():
    from apps.build.views import latest_prices

    p = latest_prices()
    if not p:
        return
    lines = [f"{v['label']}: ₹{v['price']:,.0f} per {v['unit']}" for v in p.values()]
    put("prices", "city", title="Current construction material and labour rates in Hyderabad", text="Rates the Nivaas budget estimator uses today: " + "; ".join(lines) + ".", url="/dashboard/budget", kind="prices estimate cost")


def reindex_all():
    from apps.listings.models import Land, PortfolioProject, Product, PropertyListing
    from apps.providers.models import Provider

    load_knowledge_files()
    Chunk.objects.all().delete()
    for d in KnowledgeDoc.objects.all():
        index_doc(d)
    for p in Provider.objects.select_related("category", "base_locality", "owner"):
        index_provider(p)
    for l in Land.objects.select_related("provider", "locality"):
        index_land(l)
    for h in PropertyListing.objects.select_related("provider", "locality").prefetch_related("units"):
        index_listing(h)
    for p in Product.objects.select_related("provider__base_locality"):
        index_product(p)
    for w in PortfolioProject.objects.select_related("provider__category", "locality"):
        index_portfolio(w)
    index_prices()
    return Chunk.objects.count()
