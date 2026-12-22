from django.urls import path

from . import views

urlpatterns = [
    path("provider-categories/", views.CategoryList.as_view()),
    path("providers/", views.ProviderList.as_view()),
    path("providers/me/", views.MyProvider.as_view()),
    path("providers/me/submit/", views.SubmitForVerification.as_view()),
    path("providers/me/availability/", views.Availability.as_view()),
    path("providers/me/documents/", views.MyDocuments.as_view()),
    path("providers/me/logo/", views.MyLogo.as_view()),
    path("providers/me/documents/<uuid:pk>/", views.MyDocumentDelete.as_view()),
    path("providers/me/team/", views.Team.as_view()),
    path("providers/me/team/<uuid:pk>/", views.TeamMemberRemove.as_view()),
    path("providers/<str:key>/", views.ProviderDetail.as_view()),
    path("moderation/providers/", views.ModerationQueue.as_view()),
    path("moderation/providers/<uuid:pk>/<str:action>/", views.Moderate.as_view()),
]
