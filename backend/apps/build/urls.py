from django.urls import path

from . import views

urlpatterns = [
    path("build-steps/", views.BuildSteps.as_view()),
    path("estimator/prices/", views.Prices.as_view()),
    path("estimator/calibration/", views.Calibration.as_view()),
    path("moderation/prices/", views.PriceAdmin.as_view()),
    path("moderation/metrics/", views.Metrics.as_view()),
]
