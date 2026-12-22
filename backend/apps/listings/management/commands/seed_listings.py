"""Sample lands and shop products for the sample providers (idempotent). Run after seed_providers."""

from django.core.management.base import BaseCommand

from apps.geo.models import Locality
from apps.listings.models import Land, Product
from apps.providers.models import Provider

LANDS = [
    ("Premium corner plot", "kokapet", "Residential", 300, 13500000, "East", "40 ft road", "HMDA approved", ["Corner plot", "Gated layout"], True),
    ("Residential plot near ORR", "tellapur", "Residential", 200, 6200000, "North", "30 ft road", "Bank loan approved", ["Clear title"], False),
    ("Villa plot in gated community", "narsingi", "Residential", 267, 11800000, "West", "33 ft road", "HMDA approved", ["Clubhouse", "Underground drainage"], True),
    ("Compact plot, ready to build", "kompally", "Residential", 150, 4100000, "East", "30 ft road", "DTCP approved", ["Electricity connection"], False),
    ("Commercial frontage plot", "kondapur", "Commercial", 420, 36000000, "North", "60 ft road", "", ["Main road", "Mixed use"], False),
    ("Budget plot near airport", "shamshabad", "Residential", 180, 3200000, "South", "30 ft road", "HMDA approved", ["Near metro plan"], False),
    ("Farm land for weekend home", "shamshabad", "Agricultural", 4840, 24000000, "East", "Village road", "", ["Borewell", "Fenced"], False),
    ("Plot in established colony", "uppal", "Residential", 166, 5400000, "West", "25 ft road", "", ["Clear title", "Schools nearby"], False),
]

PAINTS = [
    ("sri-venkateswara-paints", "paint", "Asian Paints", "Royale Luxury Emulsion", "Interior · Soft sheen", ["white", "ivory", "sage", "blush"], [("1 L", 720), ("4 L", 2700), ("10 L", 6400), ("20 L", 12500)]),
    ("sri-venkateswara-paints", "paint", "Asian Paints", "Apex Ultima", "Exterior · Weatherproof", ["white", "ivory", "terracotta", "charcoal"], [("1 L", 610), ("4 L", 2300), ("10 L", 5500), ("20 L", 10800)]),
    ("colour-world", "paint", "Berger", "Silk Glamour", "Interior · High sheen", ["white", "sky", "navy", "blush"], [("1 L", 650), ("4 L", 2480), ("10 L", 5900)]),
    ("colour-world", "paint", "Berger", "WeatherCoat Long Life", "Exterior · 10 yr", ["ivory", "terracotta", "sage"], [("4 L", 2600), ("10 L", 6200), ("20 L", 12100)]),
    ("nerolac-colour-studio", "paint", "Nerolac", "Impressions HD", "Interior · Matt", ["white", "sage", "charcoal", "sky"], [("1 L", 560), ("4 L", 2100), ("10 L", 5100)]),
    ("nerolac-colour-studio", "primer", "Nerolac", "Primer Plus", "Primer · Interior/Exterior", ["white"], [("4 L", 980), ("10 L", 2300), ("20 L", 4400)]),
    ("dulux-paint-centre", "paint", "Dulux", "Velvet Touch", "Interior · Pearl", ["white", "ivory", "blush", "navy"], [("1 L", 690), ("4 L", 2600), ("10 L", 6300)]),
    ("dulux-paint-centre", "paint", "Dulux", "Weathershield Max", "Exterior · Anti-algae", ["white", "terracotta", "charcoal"], [("4 L", 2500), ("10 L", 6000), ("20 L", 11800)]),
]

MATERIALS = [
    ("balaji-cement-steel", "cement", "UltraTech", "OPC 53 grade cement", "bag", [("1 bag (50 kg)", 380), ("50 bags", 18500)]),
    ("balaji-cement-steel", "steel", "Tata Tiscon", "TMT bars Fe550D", "kg", [("Per kg", 64), ("1 tonne", 62000)]),
    ("balaji-cement-steel", "sand", "Local", "M-sand (plastering)", "cft", [("Per cft", 52), ("1 truck (400 cft)", 19500)]),
    ("hyderabad-bricks-co", "bricks", "HBC", "Red clay bricks", "piece", [("Per brick", 9), ("1000 bricks", 8600)]),
    ("hyderabad-bricks-co", "bricks", "HBC", "AAC blocks 600×200×150", "piece", [("Per block", 62), ("100 blocks", 5900)]),
    ("hyderabad-bricks-co", "sand", "Local", "Aggregate 20 mm", "cft", [("Per cft", 44), ("1 truck (400 cft)", 16800)]),
]


class Command(BaseCommand):
    help = "Create sample lands and products (idempotent)."

    def handle(self, *args, **opts):
        prov = {p.slug: p for p in Provider.objects.filter(owner__email__startswith="sample+")}
        loc = {l.slug: l for l in Locality.objects.all()}
        seller = prov.get("hyderabad-land-bank")
        if not seller:
            self.stdout.write(self.style.ERROR("Run seed_providers first."))
            return

        for title, l, kind, area, price, facing, road, approvals, features, featured in LANDS:
            Land.objects.update_or_create(
                provider=seller, title=title,
                defaults={"locality": loc[l], "location": loc[l].centre, "land_type": kind, "area_sqyd": area, "price": price, "facing": facing,
                          "road": road, "approvals": approvals, "features": features, "featured": featured,
                          "description": f"{area} sq yd {kind.lower()} plot in {loc[l].name}, {facing.lower()} facing on a {road}."},
            )

        for slug, kind, brand, name, finish, colours, variants in PAINTS:
            Product.objects.update_or_create(
                provider=prov[slug], name=name,
                defaults={"kind": kind, "brand": brand, "finish": finish, "unit": "litre", "colours": colours,
                          "variants": [{"label": a, "price": b} for a, b in variants], "price": min(b for _, b in variants)},
            )
        for slug, kind, brand, name, unit, variants in MATERIALS:
            Product.objects.update_or_create(
                provider=prov[slug], name=name,
                defaults={"kind": kind, "brand": brand, "unit": unit, "variants": [{"label": a, "price": b} for a, b in variants], "price": min(b for _, b in variants)},
            )
        self.stdout.write(self.style.SUCCESS(f"Sample lands: {Land.objects.filter(provider=seller).count()}, products: {Product.objects.filter(provider__in=prov.values()).count()}"))
