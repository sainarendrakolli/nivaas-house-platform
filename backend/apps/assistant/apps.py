from django.apps import AppConfig


class AssistantConfig(AppConfig):
    name = "apps.assistant"
    verbose_name = "Help assistant (RAG chatbot)"

    def ready(self):
        from . import signals  # noqa: F401
