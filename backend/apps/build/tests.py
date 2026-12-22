from django.core.cache import cache
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.providers.services import create_provider_for


@override_settings(PROVIDER_AUTO_PUBLISH=True, CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class BuildTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_geo", verbosity=0)

    def setUp(self):
        cache.clear()
        self.admin = User.objects.create_user(email="admin@example.com", is_staff=True)

    def test_prices_locality_override_and_admin(self):
        r = self.client.get("/api/v1/estimator/prices/?locality=kokapet").data
        self.assertEqual(r["prices"]["cement"]["price"], 380.0)
        self.client.force_authenticate(self.admin)
        self.client.post("/api/v1/moderation/prices/", [{"material": "cement", "price": 410, "locality": "kokapet"}], format="json")
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/estimator/prices/?locality=kokapet").data["prices"]["cement"], {**self.client.get("/api/v1/estimator/prices/?locality=kokapet").data["prices"]["cement"], "price": 410.0, "scope": "locality"})
        self.assertEqual(self.client.get("/api/v1/estimator/prices/?locality=uppal").data["prices"]["cement"]["price"], 380.0)
        self.assertEqual(self.client.post("/api/v1/moderation/prices/", {"material": "cement", "price": 1}, format="json").status_code, 401)

    def test_calibration_from_actual_costs(self):
        u = User.objects.create_user(email="d@example.com", account_type="developer")
        create_provider_for(u, "Sri", locality="gachibowli")
        self.client.force_authenticate(u)
        for cost in (2_400_000, 3_000_000, 2_700_000):
            self.client.post("/api/v1/me/portfolio/", {"title": "H", "locality": "kondapur", "area_sqft": 1500, "year": 2025, "actual_cost": cost}, format="json")
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/estimator/calibration/?locality=kondapur").data, {"per_sqft": 1800, "n": 3, "scope": "locality"})
        self.assertNotIn("actual_cost", self.client.get("/api/v1/portfolio/").data["results"][0])

    def test_steps_and_metrics(self):
        self.assertEqual(self.client.get("/api/v1/build-steps/").data[0]["code"], "overview")
        self.client.force_authenticate(self.admin)
        steps = self.client.get("/api/v1/build-steps/?all=1").data
        steps[3]["enabled"] = False
        self.client.put("/api/v1/build-steps/", steps, format="json")
        self.client.force_authenticate(None)
        self.assertNotIn("design", [s["code"] for s in self.client.get("/api/v1/build-steps/").data])
        self.client.force_authenticate(self.admin)
        self.assertIn("orders_week", self.client.get("/api/v1/moderation/metrics/").data)
