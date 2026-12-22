"""Find the passages that answer a question: Postgres full-text search (prefix OR query, weighted title/kind/text)
plus trigram similarity for typos, with boosts for the locality, listing type and budget the question mentions."""

import re

from django.contrib.postgres.search import SearchQuery, SearchRank, TrigramSimilarity
from django.db.models import Case, F, FloatField, Q, Value, When

from apps.geo.models import Locality

from .models import Chunk

STOP = set(
    "a an and are as at be by can could do does for from get give has have how i if in into is it its me my of on or our please show tell "
    "that the their them there these this to us was we what when where which who why will with would you your near around any some much many "
    "want looking need find best good list all about i'm im also than".split()
)
INTENTS = [
    (r"\b(plot|plots|land|lands|site|sq ?yd|acre)\b", "land"),
    (r"\b(flat|flats|apartment|apartments|villa|villas|home|homes|house|houses|bhk|buy)\b", "home"),
    (r"\b(paint|paints|emulsion|primer|colou?r)\b", "paint"),
    (r"\b(cement|steel|sand|brick|bricks|tiles?|sanitary|hardware|electrical|material|materials)\b", "material"),
    (r"\b(interior|interiors|designer|designers|modular|kitchen|wardrobe|furniture|decor|lighting)\b", "interior"),
    (r"\b(developer|developers|builder|builders|construction company)\b", "developer"),
    (r"\b(worker|workers|mason|carpenter|electrician|plumber|painter|tiler|welder|labour)\b", "worker"),
    (r"\b(cost|budget|estimate|price of building|per sq ?ft|rate|rates)\b", "prices"),
]


def parse_budget(q):
    """'under 80 lakh', 'below 1.2 cr', 'within 50L' → rupees."""
    m = re.search(r"(under|below|within|less than|upto|up to|max|budget(?: of)?)\s*(?:rs\.?|₹)?\s*([\d.]+)\s*(cr|crore|crores|l|lakh|lakhs|lac|k)?", q)
    if not m:
        return None
    n = float(m.group(2))
    unit = (m.group(3) or "").lower()
    mult = 1e7 if unit.startswith("cr") else 1e5 if unit in ("l", "lakh", "lakhs", "lac") else 1e3 if unit == "k" else (1e5 if n < 500 else 1)
    return int(n * mult)


def terms_of(q):
    q = re.sub(r"(\d)\s*bhk", r"\1 bhk", q)
    words = [w for w in re.findall(r"[a-z0-9]+", q) if w not in STOP and (len(w) > 1 or w.isdigit())]
    return list(dict.fromkeys(words))[:14]


def detect_localities(q):
    found = []
    for name in Locality.objects.values_list("name", flat=True):
        if re.search(rf"\b{re.escape(name.lower())}\b", q):
            found.append(name)
    return found


def retrieve(question, *, k=6, partner=False, locality_hint=None):
    q = question.lower()
    terms = terms_of(q)
    if not terms:
        return [], {}
    query = SearchQuery(" | ".join(f"{t}:*" for t in terms), search_type="raw", config="english")
    intents = {name for pat, name in INTENTS if re.search(pat, q)}
    locs = detect_localities(q)
    budget = parse_budget(q)

    boosts = [When(audience="partner", then=Value(0.15 if partner else -0.1))]
    for name in locs or ([locality_hint] if locality_hint else []):
        boosts.append(When(locality__iexact=name, then=Value(0.6 if locs else 0.15)))
    score_kind = []
    for i in intents:
        score_kind.append(When(kind__icontains=i, then=Value(0.5)))
        score_kind.append(When(source={"home": "listing", "land": "land", "prices": "prices"}.get(i, "-"), then=Value(0.5)))

    qs = Chunk.objects.annotate(
        rank=SearchRank(F("search"), query, cover_density=True),
        sim=TrigramSimilarity("title", q[:200]),
        b1=Case(*boosts, default=Value(0.0), output_field=FloatField()),
        b2=Case(*score_kind, default=Value(0.0), output_field=FloatField()) if score_kind else Value(0.0, output_field=FloatField()),
    ).filter(Q(search=query) | Q(sim__gt=0.25))
    if "land" in intents and "home" not in intents:
        qs = qs.exclude(source="listing")
    elif "home" in intents and "land" not in intents:
        qs = qs.exclude(source="land")
    if budget:
        qs = qs.exclude(Q(source__in=["land", "listing"]) & Q(price__gt=budget * 1.1))
    if locs:
        # Listings elsewhere are noise when the user named a place.
        qs = qs.exclude(Q(source__in=["land", "listing"]) & ~Q(locality__in=locs))
    qs = qs.annotate(score=F("rank") * 2 + F("sim") + F("b1") + F("b2")).order_by("-score")[: k * 3]

    picked, per_source = [], {}
    for c in qs:
        if per_source.get(c.source, 0) >= 4:
            continue
        per_source[c.source] = per_source.get(c.source, 0) + 1
        picked.append(c)
        if len(picked) >= k:
            break
    return picked, {"intents": sorted(intents), "localities": locs, "budget": budget}
