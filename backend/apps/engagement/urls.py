from django.urls import path

from . import views

urlpatterns = [
    path("threads/", views.Threads.as_view()),
    path("threads/unread/", views.Unread.as_view()),
    path("threads/<uuid:pk>/", views.ThreadDetail.as_view()),
    path("threads/<uuid:pk>/messages/", views.ThreadMessages.as_view()),
    path("threads/<uuid:pk>/status/", views.ThreadStatus.as_view()),
    path("me/wishlist/", views.Wishlist.as_view()),
    path("me/wishlist/<str:item_type>/<str:item_id>/", views.WishlistRemove.as_view()),
    path("me/places/", views.Places.as_view()),
    path("me/places/<uuid:pk>/", views.PlaceRemove.as_view()),
    path("me/build/", views.MyBuild.as_view()),
    path("orders/", views.Orders.as_view()),
    path("orders/<uuid:pk>/status/", views.OrderStatus.as_view()),
    path("partner/orders/", views.ShopOrders.as_view()),
    path("providers/<slug:slug>/reviews/", views.ProviderReviews.as_view()),
    path("moderation/reviews/", views.ReviewModeration.as_view()),
    path("me/requirements/", views.MyRequirements.as_view()),
    path("me/requirements/<uuid:pk>/", views.MyRequirement.as_view()),
    path("me/requirements/<uuid:pk>/proposals/", views.RequirementProposals.as_view()),
    path("proposals/<uuid:pk>/status/", views.ProposalStatus.as_view()),
    path("me/proposals/", views.MyProposals.as_view()),
    path("opportunities/", views.Opportunities.as_view()),
    path("opportunities/<uuid:pk>/propose/", views.SendProposal.as_view()),
]
