import shutil
import tempfile

from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import Role, User

from .models import Provider, ProviderCategory

MEDIA = tempfile.mkdtemp()
TEST_SETTINGS = dict(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
    MEDIA_ROOT=MEDIA,
    PROVIDER_AUTO_PUBLISH=False,
)


@override_settings(**TEST_SETTINGS)
class ProviderFlowTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_geo", verbosity=0)

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        cache.clear()
        from config.celery import app

        app.conf.task_always_eager = True
        self.dev = User.objects.create_user(email="dev@example.com", account_type="developer")
        self.mod = User.objects.create_user(email="mod@example.com", account_type="customer")
        self.mod.add_role(Role.MODERATOR)

    def as_(self, user):
        self.client.force_authenticate(user)

    def create_dev_profile(self, **extra):
        self.as_(self.dev)
        body = {
            "category": "developer", "display_name": "Ravi Homes", "phone": "9000000000", "locality_slug": "gachibowli",
            "years_experience": 8, "bio": "Duplex specialists.", "attributes": {"specialities": "Villas, Duplex", "rera_no": "P1"}, **extra,
        }
        return self.client.post("/api/v1/providers/me/", body, format="json")

    def test_categories_seeded_with_schema(self):
        r = self.client.get("/api/v1/provider-categories/?group=worker")
        codes = [c["code"] for c in r.data]
        self.assertIn("mason", codes)
        self.assertEqual(r.data[0]["attribute_schema"][0]["key"], "daily_rate")

    def test_full_lifecycle_draft_submit_approve_public(self):
        r = self.create_dev_profile()
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["status"], "draft")
        self.assertEqual(r.data["attributes"]["specialities"], ["Villas", "Duplex"])
        self.assertEqual(r.data["locality"]["slug"], "gachibowli")
        self.assertEqual(r.data["missing"], [])
        pid = r.data["id"]

        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/providers/?group=developer").data["count"], 0)
        self.assertEqual(self.client.get(f"/api/v1/providers/{pid}/").status_code, 404)

        self.as_(self.dev)
        self.assertEqual(self.client.post("/api/v1/providers/me/submit/").data["status"], "pending")
        self.assertEqual(self.client.post("/api/v1/providers/me/submit/").status_code, 400)

        self.as_(self.mod)
        queue = self.client.get("/api/v1/moderation/providers/").data
        self.assertEqual([p["id"] for p in queue["results"]], [pid])
        r = self.client.post(f"/api/v1/moderation/providers/{pid}/approve/")
        self.assertEqual(r.data["status"], "approved")
        self.assertEqual(mail.outbox[-1].subject, "You're live on Nivaas")

        self.client.force_authenticate(None)
        lst = self.client.get("/api/v1/providers/?group=developer&lat=17.44&lng=78.35").data
        self.assertEqual(lst["count"], 1)
        self.assertLess(lst["results"][0]["distance_km"], 1)
        self.assertEqual(self.client.get("/api/v1/providers/ravi-homes/").data["display_name"], "Ravi Homes")

    def test_submit_blocked_until_complete(self):
        self.create_dev_profile(phone="", attributes={})
        r = self.client.post("/api/v1/providers/me/submit/")
        self.assertEqual(r.status_code, 400)
        self.assertIn("phone", r.data["missing"])
        self.assertIn("attributes.specialities", r.data["missing"])

    def test_reject_requires_reason_and_edit_returns_to_draft(self):
        pid = self.create_dev_profile().data["id"]
        self.client.post("/api/v1/providers/me/submit/")
        self.as_(self.mod)
        self.assertEqual(self.client.post(f"/api/v1/moderation/providers/{pid}/reject/", {}, format="json").status_code, 400)
        r = self.client.post(f"/api/v1/moderation/providers/{pid}/reject/", {"reason": "RERA certificate is blurry."}, format="json")
        self.assertEqual(r.data["status"], "rejected")
        self.assertIn("needs changes", mail.outbox[-1].subject)
        self.as_(self.dev)
        me = self.client.get("/api/v1/providers/me/").data
        self.assertEqual(me["rejection_reason"], "RERA certificate is blurry.")
        r = self.client.patch("/api/v1/providers/me/", {"bio": "Updated"}, format="json")
        self.assertEqual(r.data["status"], "draft")
        self.assertEqual(self.client.post("/api/v1/providers/me/submit/").data["status"], "pending")

    def test_category_must_match_account_type(self):
        r = self.create_dev_profile(category="mason")
        self.assertEqual(r.status_code, 400)
        self.assertIn("category", r.data)

    def test_parent_category_rejected_for_workers(self):
        w = User.objects.create_user(email="w@example.com", account_type="worker")
        self.as_(w)
        r = self.client.post("/api/v1/providers/me/", {"category": "worker", "display_name": "Suresh"}, format="json")
        self.assertEqual(r.status_code, 400)
        r = self.client.post("/api/v1/providers/me/", {"category": "mason", "display_name": "Suresh", "attributes": {"daily_rate": "950", "languages": "Telugu"}}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["attributes"]["daily_rate"], 950)
        r = self.client.post("/api/v1/providers/me/availability/", {"is_available": False}, format="json")
        self.assertFalse(r.data["is_available"])

    def test_invalid_attribute_type(self):
        w = User.objects.create_user(email="w@example.com", account_type="worker")
        self.as_(w)
        r = self.client.post("/api/v1/providers/me/", {"category": "mason", "display_name": "S", "attributes": {"daily_rate": "lots"}}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_customers_and_non_moderators_blocked(self):
        cust = User.objects.create_user(email="c@example.com", account_type="customer")
        self.as_(cust)
        self.assertEqual(self.client.get("/api/v1/providers/me/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/moderation/providers/").status_code, 403)
        pid = self.create_dev_profile().data["id"]
        self.as_(self.dev)
        self.assertEqual(self.client.post(f"/api/v1/moderation/providers/{pid}/approve/").status_code, 403)

    def test_document_upload_validation(self):
        self.create_dev_profile()
        ok = SimpleUploadedFile("rera.pdf", b"%PDF-1.4 test", content_type="application/pdf")
        r = self.client.post("/api/v1/providers/me/documents/", {"doc_type": "rera", "file": ok}, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        bad = SimpleUploadedFile("run.exe", b"MZ", content_type="application/octet-stream")
        self.assertEqual(self.client.post("/api/v1/providers/me/documents/", {"doc_type": "other", "file": bad}, format="multipart").status_code, 400)
        docs = self.client.get("/api/v1/providers/me/").data["documents"]
        self.assertEqual(len(docs), 1)
        self.assertEqual(self.client.delete(f"/api/v1/providers/me/documents/{docs[0]['id']}/").status_code, 204)

    def test_seed_and_filters(self):
        call_command("seed_providers", verbosity=0)
        call_command("seed_providers", verbosity=0)
        self.assertEqual(Provider.objects.count(), 6 + 6 + 5 + 1 + 32)
        r = self.client.get("/api/v1/providers/?category=worker&limit=100")
        self.assertEqual(r.data["count"], 32)
        masons = self.client.get("/api/v1/providers/?category=mason").data
        self.assertTrue(all(p["category"] == "mason" for p in masons["results"]))
        avail = self.client.get("/api/v1/providers/?group=worker&available=1&limit=100").data["count"]
        self.assertLess(avail, 32)
        near = self.client.get("/api/v1/providers/?group=shop&category=paint-shop&lat=17.4401&lng=78.3489").data["results"]
        self.assertEqual(near[0]["display_name"], "Nerolac Colour Studio")
        self.assertEqual(ProviderCategory.objects.get(code="developer").group, "developer")


@override_settings(**{**TEST_SETTINGS, "PROVIDER_AUTO_PUBLISH": True})
class AutoPublishTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_geo", verbosity=0)

    def setUp(self):
        cache.clear()
        from config.celery import app

        app.conf.task_always_eager = True
        self.mod = User.objects.create_user(email="mod@example.com", account_type="customer", is_staff=True)

    def test_new_profile_is_live_then_verified(self):
        u = User.objects.create_user(email="i@example.com", account_type="interior")
        self.client.force_authenticate(u)
        r = self.client.post("/api/v1/providers/me/", {"category": "interior-studio", "display_name": "Nook", "phone": "9", "locality_slug": "gachibowli", "attributes": {"style": "Minimal"}}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["status"], "approved")
        self.assertFalse(r.data["verified"])
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/providers/?group=interior").data["count"], 1)

        self.client.force_authenticate(u)
        self.assertIsNotNone(self.client.post("/api/v1/providers/me/submit/").data["submitted_at"])
        self.client.force_authenticate(self.mod)
        q = self.client.get("/api/v1/moderation/providers/").data["results"]
        self.assertEqual([p["display_name"] for p in q], ["Nook"])
        r = self.client.post(f"/api/v1/moderation/providers/{q[0]['id']}/approve/")
        self.assertTrue(r.data["verified"])

    def test_rejected_profile_goes_back_to_review_after_edit(self):
        u = User.objects.create_user(email="s@example.com", account_type="shop")
        self.client.force_authenticate(u)
        pid = self.client.post("/api/v1/providers/me/", {"category": "paint-shop", "display_name": "Paints"}, format="json").data["id"]
        self.client.force_authenticate(self.mod)
        self.client.post(f"/api/v1/moderation/providers/{pid}/reject/", {"reason": "Fake shop"}, format="json")
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/providers/?group=shop").data["count"], 0)
        self.client.force_authenticate(u)
        self.assertEqual(self.client.patch("/api/v1/providers/me/", {"bio": "Real"}, format="json").data["status"], "pending")
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/providers/?group=shop").data["count"], 0)

    def test_logo_upload(self):
        from io import BytesIO

        from PIL import Image

        u = User.objects.create_user(email="d@example.com", account_type="developer")
        self.client.force_authenticate(u)
        self.client.post("/api/v1/providers/me/", {"category": "developer", "display_name": "Dev"}, format="json")
        buf = BytesIO()
        Image.new("RGB", (40, 40), "teal").save(buf, "PNG")
        r = self.client.post("/api/v1/providers/me/logo/", {"image": SimpleUploadedFile("l.png", buf.getvalue(), content_type="image/png")}, format="multipart")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertTrue(r.data["logo"].startswith("http://testserver/media/providers/"))
