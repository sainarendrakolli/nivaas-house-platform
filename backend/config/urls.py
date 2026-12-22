from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health(_request):
    return JsonResponse({"status": "ok"})


admin.site.site_header = "Nivaas admin"
admin.site.site_title = "Nivaas admin"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", health),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/geo/", include("apps.geo.urls")),
    path("api/v1/", include("apps.providers.urls")),
    path("api/v1/", include("apps.listings.urls")),
    path("api/v1/", include("apps.engagement.urls")),
    path("api/v1/", include("apps.build.urls")),
    path("api/v1/", include("apps.assistant.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
elif getattr(settings, "SERVE_MEDIA", False):
    # Demo only: serve uploads from local disk in production (they vanish on redeploy on most free hosts; prefer USE_S3).
    from django.urls import re_path
    from django.views.static import serve

    urlpatterns += [re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT})]
