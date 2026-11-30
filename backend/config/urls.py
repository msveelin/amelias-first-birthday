"""Root URL configuration. Every domain app owns its own router (SRS 8.1)."""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from apps.events.urls import event_urlpatterns, qr_urlpatterns, schedule_urlpatterns

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.users.urls")),
    path("api/event/", include(event_urlpatterns)),
    path("api/schedule/", include(schedule_urlpatterns)),
    path("api/qr/", include(qr_urlpatterns)),
    path("api/guests/", include("apps.guests.urls")),
    path("api/games/", include("apps.games.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
