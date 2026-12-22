from unittest import mock

from django.core.cache import cache
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.providers.services import create_provider_for

S = dict(PROVIDER_AUTO_PUBLISH=True, CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}, LLM_PROVIDER="none")


@override_settings(**S)
class AssistantTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_geo", verbosity=0)

    def setUp(self):
        cache.clear()
        call_command("index_knowledge", verbosity=0)

    def ask(self, q, **kw):
        return self.client.post("/api/v1/assistant/chat/", {"message": q, **kw}, format="json").data

    def test_answers_from_help_articles_without_a_model(self):
        r = self.ask("I forgot my password, what do I do?")
        self.assertEqual(r["mode"], "search")
        self.assertIn("Forgot password", r["answer"])
        self.assertEqual(r["sources"][0]["url"], "/forgot-password")

    def test_live_listing_is_indexed_and_filtered(self):
        u = User.objects.create_user(email="l@example.com", account_type="land_seller")
        create_provider_for(u, "Hyd Lands", locality="kondapur")
        self.client.force_authenticate(u)
        with self.captureOnCommitCallbacks(execute=True):
            self.client.post("/api/v1/me/lands/", {"title": "Corner plot near lake", "locality": "kondapur", "area_sqyd": 240, "price": 9000000}, format="json")
            self.client.post("/api/v1/me/lands/", {"title": "Big farm plot", "locality": "kondapur", "area_sqyd": 2000, "price": 50000000}, format="json")
        self.client.force_authenticate(None)
        r = self.ask("plots in Kondapur under 1 crore")
        titles = [s["title"] for s in r["sources"]]
        self.assertTrue(any("Corner plot" in t for t in titles), titles)
        self.assertFalse(any("Big farm" in t for t in titles), titles)
        self.assertEqual(r["meta"]["budget"], 10000000)

    @override_settings(LLM_PROVIDER="gemini", LLM_API_KEY="k")
    def test_llm_answer_keeps_cited_sources(self):
        with mock.patch("apps.assistant.llm.chat", return_value="Use Forgot password on the login page [1].") as chat:
            r = self.ask("reset password", history=[{"role": "assistant", "content": "hi"}, {"role": "user", "content": "hello"}])
        self.assertEqual((r["mode"], len(r["sources"])), ("llm", 1))
        system, msgs = chat.call_args[0]
        self.assertIn("CONTEXT", msgs[-1]["content"])
        self.assertEqual(msgs[0]["role"], "user")

    @override_settings(LLM_PROVIDER="gemini", LLM_API_KEY="k")
    def test_llm_failure_falls_back(self):
        from apps.assistant.llm import LLMError

        with mock.patch("apps.assistant.llm.chat", side_effect=LLMError("down")):
            r = self.ask("how is the budget estimate calculated")
        self.assertEqual(r["mode"], "error")
        self.assertIn("estimate", r["answer"].lower())
