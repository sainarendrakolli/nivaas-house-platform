from django.urls import path

from .views import CityList, LocalityList, ResolveLocality

urlpatterns = [
    path("cities/", CityList.as_view()),
    path("localities/", LocalityList.as_view()),
    path("localities/resolve/", ResolveLocality.as_view()),
]
