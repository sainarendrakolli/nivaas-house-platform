import re

from django.core import mail
from django.core.cache import cache
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import User

TEST_SETTINGS = dict(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}},
    FRONTEND_URL="http://front.test",
)
PW = "Strong-pass-42"


@override_settings(**TEST_SETTINGS)
class AuthTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_geo", verbosity=0)

    def setUp(self):
        cache.clear()
        from config.celery import app

        app.conf.task_always_eager = True

    def register(self, **kw):
        body = {"name": "Irfan", "email": "a@example.com", "password": PW, "account_type": "customer", **kw}
        return self.client.post("/api/v1/auth/register/", body, format="json")

    def login(self, email="a@example.com", password=PW):
        return self.client.post("/api/v1/auth/login/", {"email": email, "password": password}, format="json")

    def test_register_general_user(self):
        r = self.register(email="New@Example.com")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["user"]["account_type"], "customer")
        self.assertEqual(r.data["user"]["roles"], ["customer"])
        self.assertIn("access", r.data)
        self.assertEqual(mail.outbox[-1].subject, "Welcome to Nivaas!")
        self.assertIn("http://front.test/dashboard", mail.outbox[-1].alternatives[0][0])
        self.assertFalse(User.objects.get(email="new@example.com").check_password("wrong"))

    def test_register_partner_creates_live_profile(self):
        r = self.register(email="shop@example.com", account_type="shop", business_name="Colour Mart", category="tiles-sanitary", locality="kondapur", phone="9000000000")
        self.assertEqual(r.status_code, 201, r.data)
        u = User.objects.get(email="shop@example.com")
        self.assertEqual(u.provider.display_name, "Colour Mart")
        self.assertEqual(u.provider.category.code, "tiles-sanitary")
        self.assertEqual(u.provider.base_locality.slug, "kondapur")
        self.assertEqual(u.provider.status, "approved")
        self.assertIn("provider", r.data["user"]["roles"])
        self.assertIn("http://front.test/partner", mail.outbox[-1].alternatives[0][0])

    def test_register_unknown_category_falls_back_to_first_of_group(self):
        self.register(email="w@example.com", account_type="worker", category="astronaut")
        self.assertEqual(User.objects.get(email="w@example.com").provider.category.group, "worker")

    def test_register_validation(self):
        self.register()
        self.assertIn("email", self.register().data)
        self.assertIn("password", self.register(email="b@example.com", password="12345678").data)
        self.assertIn("account_type", self.register(email="c@example.com", account_type="king").data)

    def test_login(self):
        self.register()
        r = self.login()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["user"]["email"], "a@example.com")
        self.assertEqual(self.login(password="nope").status_code, 400)
        self.assertEqual(self.login(email="ghost@example.com").status_code, 400)

    def test_old_passwordless_account_is_told_to_reset(self):
        User.objects.create_user(email="old@example.com", account_type="customer")
        r = self.login(email="old@example.com")
        self.assertEqual(r.data["code"], "no_password")

    def test_forgot_and_reset_password(self):
        User.objects.create_user(email="old@example.com", account_type="customer")
        r = self.client.post("/api/v1/auth/password/forgot/", {"email": "old@example.com"}, format="json")
        self.assertEqual(r.status_code, 200)
        link = re.search(r"http://front\.test/reset-password\?uid=([\w-]+)&amp;token=([\w-]+)", mail.outbox[-1].alternatives[0][0])
        uid, token = link.group(1), link.group(2)
        bad = self.client.post("/api/v1/auth/password/reset/", {"uid": uid, "token": "x-y", "password": PW}, format="json")
        self.assertEqual(bad.status_code, 400)
        r = self.client.post("/api/v1/auth/password/reset/", {"uid": uid, "token": token, "password": PW}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertIn("access", r.data)
        self.assertEqual(self.login(email="old@example.com").status_code, 200)
        again = self.client.post("/api/v1/auth/password/reset/", {"uid": uid, "token": token, "password": "Another-pass-77"}, format="json")
        self.assertEqual(again.status_code, 400)

    def test_forgot_unknown_email_gives_same_answer(self):
        r = self.client.post("/api/v1/auth/password/forgot/", {"email": "nobody@example.com"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(mail.outbox), 0)

    def test_me_requires_auth_and_type_is_read_only(self):
        self.assertEqual(self.client.get("/api/v1/auth/me/").status_code, 401)
        access = self.register().data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        r = self.client.patch("/api/v1/auth/me/", {"name": "Irfan S", "account_type": "developer"}, format="json")
        self.assertEqual(r.data["name"], "Irfan S")
        self.assertEqual(r.data["account_type"], "customer")
