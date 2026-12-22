from django.contrib.gis.geos import Point
from django.core.management.base import BaseCommand
from django.utils.text import slugify

from apps.geo.models import City, Locality

# Approximate locality centres (lat, lng). Refine boundaries later in admin.
HYDERABAD = {
    "name": "Hyderabad",
    "state": "Telangana",
    "centre": (17.3850, 78.4867),
    "localities": [
        ("Gachibowli", 17.4401, 78.3489, "500032"),
        ("HITEC City", 17.4483, 78.3915, "500081"),
        ("Kondapur", 17.4600, 78.3570, "500084"),
        ("Madhapur", 17.4483, 78.3915, "500081"),
        ("Kukatpally", 17.4948, 78.3996, "500072"),
        ("Miyapur", 17.4968, 78.3614, "500049"),
        ("Banjara Hills", 17.4156, 78.4347, "500034"),
        ("Jubilee Hills", 17.4325, 78.4073, "500033"),
        ("Manikonda", 17.4045, 78.3870, "500089"),
        ("Narsingi", 17.3880, 78.3560, "500075"),
        ("Kokapet", 17.3950, 78.3330, "500075"),
        ("Tellapur", 17.4630, 78.2850, "502032"),
        ("Begumpet", 17.4448, 78.4664, "500016"),
        ("Secunderabad", 17.4399, 78.4983, "500003"),
        ("Kompally", 17.5390, 78.4870, "500014"),
        ("Uppal", 17.4058, 78.5591, "500039"),
        ("LB Nagar", 17.3457, 78.5522, "500074"),
        ("Shamshabad", 17.2403, 78.4294, "501218"),
    ],
}


class Command(BaseCommand):
    help = "Seed Hyderabad and its localities (idempotent)."

    def handle(self, *args, **opts):
        lat, lng = HYDERABAD["centre"]
        city, _ = City.objects.update_or_create(
            slug="hyderabad",
            defaults={
                "name": HYDERABAD["name"],
                "state": HYDERABAD["state"],
                "centre": Point(lng, lat, srid=4326),
                "is_live": True,
            },
        )
        for name, lat, lng, pin in HYDERABAD["localities"]:
            Locality.objects.update_or_create(
                city=city,
                slug=slugify(name),
                defaults={"name": name, "centre": Point(lng, lat, srid=4326), "pincode": pin},
            )
        self.stdout.write(self.style.SUCCESS(f"Seeded {city.name} with {city.localities.count()} localities"))
