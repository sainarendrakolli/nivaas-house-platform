from django.core import mail
from django.core.cache import cache
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.providers.services import create_provider_for

S = dict(
    PROVIDER_AUTO_PUBLISH=True,
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    CELERY_TASK_ALWAYS_EAGER=True,
)


@override_settings(**S)
class EngagementTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_geo", verbosity=0)

    def setUp(self):
        cache.clear()
        self.customer = User.objects.create_user(email="c@example.com", name="Kiran Kumar", account_type="customer")

    def partner(self, email, account_type, category=None, name="Biz"):
        u = User.objects.create_user(email=email, account_type=account_type, name=name)
        create_provider_for(u, business_name=name, category=category, locality="gachibowli")
        return u

    def as_(self, u):
        self.client.force_authenticate(u)

    def test_enquiry_thread_reply_status_and_unread(self):
        dev = self.partner("d@example.com", "developer", name="Sri Builders")
        self.as_(self.customer)
        r = self.client.post("/api/v1/threads/", {"provider": dev.provider.slug, "kind": "site_visit", "subject": "Visit Skyline", "message": "Saturday 11am?", "preferred_date": "2027-01-10", "item_url": "/dashboard/homes/x"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        tid = r.data["id"]
        self.assertEqual(mail.outbox[-1].to, ["d@example.com"])
        self.as_(dev)
        inbox = self.client.get("/api/v1/threads/?box=inbox").data["results"]
        self.assertEqual((inbox[0]["unread"], inbox[0]["role"], inbox[0]["customer_email"]), (1, "partner", "c@example.com"))
        self.assertEqual(self.client.get("/api/v1/threads/unread/").data["inbox"], 1)
        detail = self.client.get(f"/api/v1/threads/{tid}/").data
        self.assertEqual(detail["messages"][0]["body"], "Saturday 11am?")
        self.assertEqual(self.client.get("/api/v1/threads/unread/").data["inbox"], 0)
        self.client.post(f"/api/v1/threads/{tid}/messages/", {"body": "Yes, see you"}, format="json")
        self.assertEqual(self.client.post(f"/api/v1/threads/{tid}/status/", {"status": "accepted"}, format="json").data["status"], "accepted")
        self.assertEqual(self.client.post(f"/api/v1/threads/{tid}/status/", {"status": "cancelled"}, format="json").status_code, 400)
        self.as_(self.customer)
        self.assertEqual(self.client.get("/api/v1/threads/unread/").data["messages"], 1)
        self.assertEqual(self.client.get(f"/api/v1/threads/{tid}/").data["messages"][1]["sender_name"], "Sri Builders")
        stranger = User.objects.create_user(email="s@example.com", account_type="customer")
        self.as_(stranger)
        self.assertEqual(self.client.get(f"/api/v1/threads/{tid}/").status_code, 404)

    def test_cannot_message_own_profile_or_bad_url(self):
        dev = self.partner("d@example.com", "developer")
        self.as_(dev)
        r = self.client.post("/api/v1/threads/", {"provider": dev.provider.slug, "subject": "x", "message": "y"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.as_(self.customer)
        r = self.client.post("/api/v1/threads/", {"provider": dev.provider.slug, "subject": "x", "message": "y", "item_url": "https://evil.example"}, format="json")
        self.assertIn("item_url", r.data)

    def test_wishlist_places_build(self):
        self.as_(self.customer)
        self.client.post("/api/v1/me/wishlist/", {"item_type": "land", "item_id": "abc"}, format="json")
        self.client.post("/api/v1/me/wishlist/", {"item_type": "land", "item_id": "abc"}, format="json")
        self.assertEqual(len(self.client.get("/api/v1/me/wishlist/").data), 1)
        self.client.delete("/api/v1/me/wishlist/land/abc/")
        self.assertEqual(self.client.get("/api/v1/me/wishlist/").data, [])
        r = self.client.post("/api/v1/me/places/", {"name": "Office", "lat": 17.44, "lng": 78.38}, format="json")
        self.assertEqual(r.data["point"], {"lat": 17.44, "lng": 78.38})
        dev = self.partner("d@example.com", "developer", name="Sri Builders")
        self.as_(self.customer)
        r = self.client.patch("/api/v1/me/build/", {"developer": dev.provider.slug, "estimate": {"mid": 4500000}, "own_plot": {"area_sqyd": 200}}, format="json")
        self.assertEqual((r.data["developer_name"], r.data["estimate"]["mid"]), ("Sri Builders", 4500000))
        self.assertEqual(self.client.get("/api/v1/me/build/").data["own_plot"], {"area_sqyd": 200})

    def test_orders_split_by_shop_priced_by_server(self):
        a = self.partner("a@example.com", "shop", category="paint-shop", name="Colour Hub")
        b = self.partner("b@example.com", "shop", category="material-supplier", name="Cement Co")
        self.as_(a)
        pa = self.client.post("/api/v1/me/products/", {"name": "Royale", "kind": "paint", "variants": [{"label": "4 L", "price": 2500}, {"label": "10 L", "price": 5800}]}, format="json").data["id"]
        self.as_(b)
        pb = self.client.post("/api/v1/me/products/", {"name": "OPC 53", "kind": "cement", "price": 380, "unit": "bag"}, format="json").data["id"]
        self.as_(self.customer)
        r = self.client.post("/api/v1/orders/", {"items": [{"product": pa, "variant": "10 L", "qty": 2, "colour": "Ivory"}, {"product": pb, "qty": 50}], "address": "Plot 4, Tellapur", "phone": "9876543210"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        totals = sorted(o["subtotal"] for o in r.data)
        self.assertEqual(totals, [11600, 19000])
        oid = next(o["id"] for o in r.data if o["provider"]["slug"] == a.provider.slug)
        self.as_(a)
        self.assertEqual(len(self.client.get("/api/v1/partner/orders/").data["results"]), 1)
        self.assertEqual(self.client.post(f"/api/v1/orders/{oid}/status/", {"status": "delivered"}, format="json").status_code, 400)
        self.assertEqual(self.client.post(f"/api/v1/orders/{oid}/status/", {"status": "confirmed"}, format="json").data["status"], "confirmed")
        self.as_(self.customer)
        self.assertEqual(self.client.post(f"/api/v1/orders/{oid}/status/", {"status": "cancelled"}, format="json").status_code, 400)

    def test_reviews_need_engagement_and_update_rating(self):
        dev = self.partner("d@example.com", "developer")
        url = f"/api/v1/providers/{dev.provider.slug}/reviews/"
        self.as_(self.customer)
        self.assertFalse(self.client.get(url).data["can_review"])
        self.assertEqual(self.client.post(url, {"rating": 5, "body": "Great"}, format="json").status_code, 403)
        self.client.post("/api/v1/threads/", {"provider": dev.provider.slug, "subject": "Hi", "message": "Quote?"}, format="json")
        self.assertEqual(self.client.post(url, {"rating": 4, "body": "Good"}, format="json").status_code, 201)
        self.client.post(url, {"rating": 2, "body": "Changed my mind"}, format="json")
        dev.provider.refresh_from_db()
        self.assertEqual((float(dev.provider.rating_avg), dev.provider.rating_count), (2.0, 1))
        self.assertEqual(self.client.get(url).data["results"][0]["author_name"], "Kiran K.")

    def test_requirements_opportunities_proposals(self):
        org = self.partner("o@example.com", "organization", name="Metro Corp")
        mason = self.partner("m@example.com", "worker", category="mason", name="Ravi Mason")
        dev = self.partner("d@example.com", "developer", name="Sri Builders")
        self.as_(org)
        rid = self.client.post("/api/v1/me/requirements/", {"title": "Staff quarters", "trades": ["Developer"], "locality": "kondapur"}, format="json").data["id"]
        self.as_(mason)
        opp = self.client.get("/api/v1/opportunities/").data["results"]
        self.assertFalse(opp[0]["matches"])
        self.as_(dev)
        self.assertTrue(self.client.get("/api/v1/opportunities/?matching=1").data["results"][0]["matches"])
        r = self.client.post(f"/api/v1/opportunities/{rid}/propose/", {"message": "We can deliver in 18 months", "quote": 120000000}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.as_(org)
        props = self.client.get(f"/api/v1/me/requirements/{rid}/proposals/").data
        self.assertEqual(props[0]["provider"]["name"], "Sri Builders")
        self.client.post(f"/api/v1/proposals/{props[0]['id']}/status/", {"status": "shortlisted"}, format="json")
        self.as_(dev)
        self.assertEqual(self.client.get("/api/v1/me/proposals/").data[0]["status"], "shortlisted")
        self.as_(mason)
        self.assertEqual(self.client.post("/api/v1/me/requirements/", {"title": "x"}, format="json").status_code, 403)

    def test_team_member_acts_for_partner(self):
        shop = self.partner("owner@example.com", "shop", category="paint-shop", name="Colour Hub")
        self.as_(shop)
        r = self.client.post("/api/v1/providers/me/team/", {"email": "staff@example.com", "name": "Asha"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertIn("reset-password", mail.outbox[-1].alternatives[0][0])
        staff = User.objects.get(email="staff@example.com")
        self.as_(staff)
        self.assertEqual(self.client.get("/api/v1/providers/me/").data["display_name"], "Colour Hub")
        self.assertEqual(self.client.post("/api/v1/me/products/", {"name": "Tractor", "kind": "paint", "price": 900}, format="json").status_code, 201)
        self.assertEqual(self.client.post("/api/v1/providers/me/team/", {"email": "x@example.com"}, format="json").status_code, 403)
        self.as_(shop)
        mid = [m for m in self.client.get("/api/v1/providers/me/team/").data["members"] if m["id"]][0]["id"]
        self.client.delete(f"/api/v1/providers/me/team/{mid}/")
        staff.refresh_from_db()
        self.assertFalse(staff.is_active)

    def test_customer_can_sell_own_land(self):
        self.as_(self.customer)
        r = self.client.post("/api/v1/me/lands/", {"title": "My plot", "locality": "tellapur", "area_sqyd": 200, "price": 6000000, "pin": {"lat": 17.46, "lng": 78.28}}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["pin"], {"lat": 17.46, "lng": 78.28})
        self.client.force_authenticate(None)
        land = self.client.get("/api/v1/lands/").data["results"][0]
        self.assertEqual(land["provider"]["name"], "Kiran Kumar")
