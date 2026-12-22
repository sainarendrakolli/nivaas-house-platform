from django.core.management import call_command
from rest_framework.test import APITestCase


class GeoTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_geo", verbosity=0)

    def test_cities(self):
        r = self.client.get("/api/v1/geo/cities/?live=1")
        self.assertEqual([c["slug"] for c in r.data], ["hyderabad"])

    def test_localities_search(self):
        r = self.client.get("/api/v1/geo/localities/?city=hyderabad&q=gachi")
        self.assertEqual(r.data[0]["name"], "Gachibowli")

    def test_resolve_nearest(self):
        r = self.client.get("/api/v1/geo/localities/resolve/?lat=17.441&lng=78.350")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["slug"], "gachibowli")
        self.assertLess(r.data["distance_km"], 1)

    def test_resolve_outside_coverage(self):
        r = self.client.get("/api/v1/geo/localities/resolve/?lat=28.61&lng=77.20")
        self.assertEqual(r.status_code, 404)

    def test_resolve_bad_input(self):
        self.assertEqual(self.client.get("/api/v1/geo/localities/resolve/?lat=x").status_code, 400)
