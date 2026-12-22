from django.urls import path

from . import views

urlpatterns = [
    path("assistant/chat/", views.Chat.as_view()),
    path("assistant/feedback/", views.Feedback.as_view()),
    path("assistant/status/", views.Status.as_view()),
]
