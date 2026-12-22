from django.urls import include, path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("lands", views.LandPublic, basename="lands")
router.register("products", views.ProductPublic, basename="products")
router.register("listings", views.ListingPublic, basename="listings")
router.register("portfolio", views.PortfolioPublic, basename="portfolio")
router.register("me/lands", views.MyLands, basename="my-lands")
router.register("me/products", views.MyProducts, basename="my-products")
router.register("me/listings", views.MyListings, basename="my-listings")
router.register("me/portfolio", views.MyPortfolio, basename="my-portfolio")

urlpatterns = [
    path("me/photos/", views.MyGallery.as_view()),
    path("me/photos/<uuid:pk>/", views.MyPhotoDelete.as_view()),
    path("moderation/listings/", views.ListingModeration.as_view()),
    path("moderation/listings/<str:kind>/<uuid:pk>/<str:act>/", views.ListingModeration.as_view()),
    path("", include(router.urls)),
]
