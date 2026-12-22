"""Approved sample providers for Hyderabad so the customer pages aren't empty in development.

Idempotent. Owners are placeholder accounts (sample+<slug>@nivaas.local).
Remove them any time with:  python manage.py seed_providers --delete
"""

import random

from django.core.management.base import BaseCommand
from django.utils import timezone
from django.utils.text import slugify

from apps.accounts.models import User
from apps.geo.models import Locality
from apps.providers.models import Provider, ProviderCategory

DEVELOPERS = [
    ("Aparna Constructions", "kondapur", 4.8, 156, 18, "Award-winning residential developer known for gated villa communities and on-time handovers across west Hyderabad.", ["Luxury villas", "High-rise"], "P02400001234", "₹2,400–3,200/sq ft", 78),
    ("Sri Sai Builders", "kukatpally", 4.6, 98, 12, "Builds independent houses on the customer's own plot, with fixed-price contracts and weekly site photo updates.", ["Independent houses", "G+2"], "P02400004421", "₹1,900–2,500/sq ft", 52),
    ("GreenBuild Homes", "gachibowli", 4.9, 203, 20, "IGBC-rated green homes with rainwater harvesting, solar rooftops and smart-home wiring as standard.", ["Eco-friendly", "Smart homes"], "P02400002210", "₹2,800–3,600/sq ft", 95),
    ("Heritage Constructions", "banjara-hills", 4.7, 134, 25, "Custom luxury homes with in-house architects and interior teams, from design to handover.", ["Premium", "Custom design"], "P02400003087", "₹3,200–4,500/sq ft", 120),
    ("Vasavi Infra", "uppal", 4.4, 61, 9, "Value apartments in east Hyderabad close to metro stations, with transparent cost sheets.", ["Affordable", "Apartments"], "P02400005510", "₹1,700–2,200/sq ft", 33),
    ("Rajapushpa Homes", "kokapet", 4.5, 88, 14, "Large gated communities along the ORR growth corridor with clubhouses and green open spaces.", ["Gated communities", "Villas"], "P02400006632", "₹2,600–3,400/sq ft", 41),
]

SHOPS = [
    ("Sri Venkateswara Paints", "paint-shop", "kukatpally", 4.8, "Asian Paints dealer", "Same day", "+91 90000 11001"),
    ("Colour World", "paint-shop", "kondapur", 4.5, "Berger dealer", "Next day", "+91 90000 11002"),
    ("Nerolac Colour Studio", "paint-shop", "gachibowli", 4.6, "Nerolac dealer", "Same day", "+91 90000 11003"),
    ("Dulux Paint Centre", "paint-shop", "uppal", 4.7, "Dulux dealer", "2 days", "+91 90000 11004"),
    ("Balaji Cement & Steel", "material-supplier", "miyapur", 4.4, "Cement, steel, sand", "Same day", "+91 90000 11005"),
    ("Hyderabad Bricks Co.", "material-supplier", "shamshabad", 4.3, "Bricks, blocks, aggregate", "Next day", "+91 90000 11006"),
]

INTERIORS = [
    ("Studio Aangan", "jubilee-hills", 4.9, 140, "Modern Indian", 1200, 0, "Warm, craft-led homes that mix Indian textiles and teak with clean modern lines. Full turnkey execution."),
    ("Livspace Hyderabad", "hitec-city", 4.6, 900, "Modular & contemporary", 900, 0, "Modular kitchens and wardrobes with factory finish and a 10-year warranty. Delivered in 45 days."),
    ("Nest & Nook", "banjara-hills", 4.8, 85, "Minimal Scandinavian", 1500, 1500, "Calm, light-filled interiors with natural wood, linen and smart storage for compact apartments."),
    ("Kalpa Interiors", "kukatpally", 4.5, 310, "Budget modular", 650, 0, "Affordable modular interiors for 2 and 3 BHK homes, with transparent per-sq-ft pricing."),
    ("Terracotta Studio", "gachibowli", 4.7, 62, "Earthy & sustainable", 1350, 1000, "Sustainable materials, lime plaster and terracotta accents for homes that stay cool naturally."),
]

TRADES = ["mason", "carpenter", "electrician", "plumber", "painter", "tiler", "welder", "site-supervisor"]
RATES = {"mason": 900, "carpenter": 1000, "electrician": 950, "plumber": 900, "painter": 800, "tiler": 950, "welder": 1000, "site-supervisor": 1500}
FIRST = ["Ramesh", "Suresh", "Mahesh", "Venkat", "Anil", "Raju", "Prakash", "Naresh", "Srikanth", "Imran", "Salim", "Krishna", "Babu", "Ganesh", "Yadagiri", "Shankar"]
LAST = ["K", "Reddy", "Goud", "Naik", "Yadav", "Khan", "Rao", "Sharma"]
LANGS = [["Telugu", "Hindi"], ["Telugu"], ["Hindi", "Urdu"], ["Telugu", "Hindi", "English"]]
WORKER_LOCS = ["kukatpally", "miyapur", "uppal", "lb-nagar", "kondapur", "manikonda", "secunderabad", "kompally"]


class Command(BaseCommand):
    help = "Create approved sample developers, shops and workers (idempotent)."

    def add_arguments(self, parser):
        parser.add_argument("--delete", action="store_true", help="Remove all sample providers and their accounts.")

    def handle(self, *args, delete=False, **opts):
        samples = User.objects.filter(email__startswith="sample+", email__endswith="@nivaas.local")
        if delete:
            n = samples.count()
            samples.delete()
            self.stdout.write(self.style.WARNING(f"Deleted {n} sample providers."))
            return

        loc = {l.slug: l for l in Locality.objects.all()}
        if not loc:
            self.stdout.write(self.style.ERROR("Run seed_geo first."))
            return
        cat = {c.code: c for c in ProviderCategory.objects.all()}
        now = timezone.now()

        def make(name, account_type, category, locality, key=None, **fields):
            slug = key or slugify(name)
            user, _ = User.objects.get_or_create(email=f"sample+{slug}@nivaas.local", defaults={"name": name, "account_type": account_type})
            Provider.objects.update_or_create(
                owner=user,
                defaults={"display_name": name, "slug": slug, "category": cat[category], "base_locality": loc[locality], "base_location": loc[locality].centre, "status": Provider.Status.APPROVED, "verified_at": now, **fields},
            )

        for name, l, rating, count, years, bio, tags, rera, band, projects in DEVELOPERS:
            make(name, "developer", "developer", l, bio=bio, years_experience=years, rating_avg=rating, rating_count=count, phone="+91 90000 20000",
                 attributes={"rera_no": rera, "price_band": band, "specialities": tags, "projects_count": projects})

        for name, code, l, rating, dealer, delivery, phone in SHOPS:
            make(name, "shop", code, l, rating_avg=rating, rating_count=40, phone=phone, attributes={"dealer_brands": dealer, "delivery_time": delivery})

        for i, (name, l, rating, projects, style, price_from, fee, bio) in enumerate(INTERIORS):
            make(name, "interior", "interior-studio", l, bio=bio, years_experience=6 + i * 2, rating_avg=rating, rating_count=projects // 3, phone=f"+91 90000 1201{i}",
                 attributes={"style": style, "price_from": price_from, "consultation_fee": fee, "services": ["Modular kitchen", "Wardrobes", "False ceiling", "Full home"]})

        make("Hyderabad Land Bank", "land_seller", "land-seller", "gachibowli", bio="Verified plots across Hyderabad with clear titles and HMDA/DTCP approvals.", years_experience=11,
             rating_avg=4.6, rating_count=52, phone="+91 90000 13000", attributes={"seller_kind": "Agent", "licence_no": "A02400001122"})

        rnd = random.Random(7)
        for i in range(32):
            trade = TRADES[i % len(TRADES)]
            name = f"{FIRST[i % len(FIRST)]} {LAST[rnd.randrange(len(LAST))]}"
            make(
                name,
                "worker",
                trade,
                WORKER_LOCS[rnd.randrange(len(WORKER_LOCS))],
                years_experience=3 + rnd.randrange(18),
                rating_avg=round(4 + rnd.random() * 0.9, 1),
                rating_count=10 + rnd.randrange(140),
                is_available=rnd.random() > 0.3,
                phone=f"+91 90000 3{i:04d}",
                key=f"{slugify(name)}-{i + 1}",
                attributes={"daily_rate": RATES[trade] + rnd.randrange(5) * 100, "languages": LANGS[rnd.randrange(len(LANGS))]},
            )

        self.stdout.write(self.style.SUCCESS(f"Sample providers ready: {Provider.objects.filter(owner__in=samples).count()}"))
