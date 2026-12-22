import shutil
import tempfile
from io import BytesIO

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.providers.services import create_provider_for

MEDIA = tempfile.mkdtemp()


def png(name="p.png", color="teal"):
    buf = BytesIO()
    Image.new("RGB", (60, 40), color).save(buf, "PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


@override_settings(
    MEDIA_ROOT=MEDIA,
    PROVIDER_AUTO_PUBLISH=True,
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
)
class ListingsTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_geo", verbosity=0)

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        cache.clear()

    def partner(self, email, account_type, category=None, name="Biz"):
        u = User.objects.create_user(email=email, account_type=account_type, phone="9")
        create_provider_for(u, business_name=name, category=category, locality="gachibowli")
        return u

    def test_land_seller_adds_land_with_photos_and_customer_sees_it(self):
        seller = self.partner("land@example.com", "land_seller", name="Plots R Us")
        self.client.force_authenticate(seller)
        r = self.client.post("/api/v1/me/lands/", {"title": "Corner plot", "land_type": "Residential", "locality": "kokapet", "area_sqyd": 250, "price": 9000000, "features": "Corner, Gated"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["features"], ["Corner", "Gated"])
        lid = r.data["id"]
        r = self.client.post(f"/api/v1/me/lands/{lid}/photos/", {"images": [png("a.png"), png("b.png", "orange")]}, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(len(r.data), 2)

        self.client.force_authenticate(None)
        lst = self.client.get("/api/v1/lands/?lat=17.395&lng=78.333").data
        self.assertEqual(lst["count"], 1)
        item = lst["results"][0]
        self.assertEqual(item["provider"]["name"], "Plots R Us")
        self.assertEqual(len(item["photos"]), 2)
        self.assertLess(item["distance_km"], 1)
        self.assertEqual(self.client.get("/api/v1/lands/?max_price=5000000").data["count"], 0)

        self.client.force_authenticate(seller)
        self.client.patch(f"/api/v1/me/lands/{lid}/", {"status": "sold"}, format="json")
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/lands/").data["count"], 0)

    def test_shop_products_with_variants(self):
        shop = self.partner("shop@example.com", "shop", "paint-shop", name="Colour Mart")
        self.client.force_authenticate(shop)
        r = self.client.post("/api/v1/me/products/", {"kind": "paint", "name": "Silk", "brand": "Berger", "unit": "litre", "colours": "white, sage", "variants": [{"label": "1 L", "price": 650}, {"label": "4 L", "price": 2400}]}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["price"], 650)
        self.assertEqual(self.client.post("/api/v1/me/products/", {"name": "No price"}, format="json").status_code, 400)
        self.client.post("/api/v1/me/products/", {"kind": "cement", "name": "OPC 53", "unit": "bag", "price": 380}, format="json")
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/products/?group=paint").data["count"], 1)
        self.assertEqual(self.client.get("/api/v1/products/?group=material").data["count"], 1)
        self.assertEqual(self.client.get("/api/v1/products/?provider=colour-mart").data["count"], 2)

    def test_permissions_by_account_type(self):
        shop = self.partner("shop@example.com", "shop", "paint-shop")
        cust = User.objects.create_user(email="c@example.com", account_type="customer")
        self.client.force_authenticate(shop)
        self.assertEqual(self.client.post("/api/v1/me/lands/", {"title": "x"}, format="json").status_code, 403)
        self.client.force_authenticate(cust)
        self.assertEqual(self.client.get("/api/v1/me/products/").status_code, 403)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/me/products/").status_code, 401)

    def test_owner_isolation_and_photo_delete(self):
        a = self.partner("a@example.com", "interior", name="Studio A")
        b = self.partner("b@example.com", "interior", name="Studio B")
        self.client.force_authenticate(a)
        pid = self.client.post("/api/v1/me/portfolio/", {"title": "Loft", "kind": "Interior", "locality": "gachibowli"}, format="json").data["id"]
        photo = self.client.post(f"/api/v1/me/portfolio/{pid}/photos/", {"images": [png()]}, format="multipart").data[0]
        self.client.force_authenticate(b)
        self.assertEqual(self.client.get(f"/api/v1/me/portfolio/{pid}/").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/v1/me/photos/{photo['id']}/").status_code, 404)
        self.client.force_authenticate(a)
        self.assertEqual(self.client.delete(f"/api/v1/me/photos/{photo['id']}/").status_code, 204)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/portfolio/?provider=studio-a").data["results"][0]["photos"], [])

    def test_profile_gallery_and_bad_image(self):
        dev = self.partner("d@example.com", "developer", name="Ravi Homes")
        self.client.force_authenticate(dev)
        self.assertEqual(self.client.post("/api/v1/me/photos/", {"images": [png()]}, format="multipart").status_code, 201)
        bad = SimpleUploadedFile("x.png", b"not an image", content_type="image/png")
        self.assertEqual(self.client.post("/api/v1/me/photos/", {"images": [bad]}, format="multipart").status_code, 400)
        self.client.force_authenticate(None)
        self.assertEqual(len(self.client.get("/api/v1/providers/ravi-homes/").data["photos"]), 1)

    def test_listing_and_hidden_provider(self):
        dev = self.partner("d@example.com", "developer", name="Ravi Homes")
        self.client.force_authenticate(dev)
        r = self.client.post("/api/v1/me/listings/", {"title": "Ravi Residency", "kind": "Apartment", "locality": "narsingi", "floors": 8, "units_per_floor": 4, "bhk": 3, "built_up_sqft": 1600, "price_per_sqft": 7500, "amenities": "Gym, Pool"}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/listings/").data["count"], 1)
        dev.provider.status = "suspended"
        dev.provider.save()
        self.assertEqual(self.client.get("/api/v1/listings/").data["count"], 0)

    def test_seed(self):
        call_command("seed_providers", verbosity=0)
        call_command("seed_listings", verbosity=0)
        call_command("seed_listings", verbosity=0)
        self.assertEqual(self.client.get("/api/v1/lands/").data["count"], 8)
        self.assertEqual(self.client.get("/api/v1/products/?group=paint").data["count"], 8)
        self.assertEqual(self.client.get("/api/v1/providers/?group=interior").data["count"], 5)

    def test_room_photos_for_walkthrough(self):
        dev = self.partner("dev@example.com", "developer", name="Builder")
        self.client.force_authenticate(dev)
        r = self.client.post("/api/v1/me/portfolio/", {"title": "Villa", "kind": "Villa", "locality": "narsingi", "bhk": 3}, format="json")
        pid = r.data["id"]
        self.client.post(f"/api/v1/me/portfolio/{pid}/photos/", {"images": [png("cover.png")]}, format="multipart")
        r = self.client.post(f"/api/v1/me/portfolio/{pid}/photos/", {"images": [png("l.png"), png("k.png"), png("k2.png")], "rooms": ["Living room", "Kitchen", "Kitchen"]}, format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        self.client.force_authenticate(None)
        photos = self.client.get(f"/api/v1/portfolio/?provider={dev.provider.slug}").data["results"][0]["photos"]
        self.assertEqual([p["room"] for p in photos], ["", "Living room", "Kitchen", "Kitchen"])

    def test_interior_products_group(self):
        shop = self.partner("f@example.com", "shop", category="furniture-decor", name="Sofa World")
        self.client.force_authenticate(shop)
        for kind in ("furniture", "lighting", "cement"):
            self.client.post("/api/v1/me/products/", {"name": kind, "kind": kind, "price": 5000}, format="json")
        self.client.force_authenticate(None)
        names = lambda q: sorted(x["name"] for x in self.client.get(f"/api/v1/products/?{q}").data["results"])
        self.assertEqual(names("group=interior"), ["furniture", "lighting"])
        self.assertEqual(names("group=material"), ["cement"])

    def test_remove_sample_data_keeps_real_accounts(self):
        call_command("seed_providers", verbosity=0)
        call_command("seed_listings", verbosity=0)
        real = self.partner("real@example.com", "land_seller", name="Real Lands")
        call_command("remove_sample_data", verbosity=0)
        from apps.listings.models import Land
        from apps.providers.models import Provider

        self.assertEqual(list(Provider.objects.values_list("owner__email", flat=True)), [real.email])
        self.assertEqual(Land.objects.count(), 0)

    def test_units_generated_editable_and_public(self):
        dev = self.partner("u@example.com", "developer", name="Builder")
        self.client.force_authenticate(dev)
        r = self.client.post("/api/v1/me/listings/", {"title": "Skyline", "kind": "Apartment", "locality": "kondapur", "towers": 2, "floors": 3, "units_per_floor": 2, "bhk": 3, "built_up_sqft": 1500, "price_per_sqft": 7000}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        lid = r.data["id"]
        units = self.client.get(f"/api/v1/me/listings/{lid}/").data["units"]
        self.assertEqual(len(units), 12)
        self.assertEqual({u["tower"] for u in units}, {"A", "B"})
        top = next(u for u in units if u["unit_no"] == "A-301")
        self.assertEqual(top["price"], 10610000)
        self.client.patch(f"/api/v1/me/listings/{lid}/units/{top['id']}/", {"status": "sold", "price": 11000000}, format="json")
        self.client.post(f"/api/v1/me/listings/{lid}/units/bulk/", {"ids": [units[-1]["id"]], "status": "held"}, format="json")
        # Structure change no longer regenerates once units were edited.
        self.client.patch(f"/api/v1/me/listings/{lid}/", {"floors": 4}, format="json")
        self.client.force_authenticate(None)
        pub = self.client.get(f"/api/v1/listings/{lid}/").data
        self.assertEqual(len(pub["units"]), 12)
        self.assertEqual(next(u for u in pub["units"] if u["unit_no"] == "A-301")["status"], "sold")

    def test_admin_hide_listing(self):
        seller = self.partner("h@example.com", "land_seller", name="Lands")
        self.client.force_authenticate(seller)
        lid = self.client.post("/api/v1/me/lands/", {"title": "Plot", "locality": "kondapur", "area_sqyd": 200, "price": 5000000}, format="json").data["id"]
        admin = User.objects.create_user(email="adm@example.com", is_staff=True)
        self.client.force_authenticate(admin)
        self.assertEqual(self.client.get("/api/v1/moderation/listings/?kind=lands").data["results"][0]["id"], lid)
        self.client.post(f"/api/v1/moderation/listings/lands/{lid}/hide/")
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/v1/lands/").data["results"], [])
