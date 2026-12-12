"""Root URL configuration. Every domain app owns its own router (SRS 8.1)."""
import os

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from apps.events.urls import event_urlpatterns, qr_urlpatterns, schedule_urlpatterns
from apps.guestbook.approvals_views import ApprovalDecision, Approvals
from apps.guestbook.urls import (
    guestbook_urlpatterns,
    prediction_urlpatterns,
    wish_urlpatterns,
)

urlpatterns = [
    # Angular owns /admin in the browser, so behind nginx Django's own admin
    # moves aside (DJANGO_ADMIN_PATH=django-admin/ in docker-compose.yml).
    path(os.getenv("DJANGO_ADMIN_PATH", "admin/"), admin.site.urls),
    path("api/auth/", include("apps.users.urls")),
    path("api/event/", include(event_urlpatterns)),
    path("api/schedule/", include(schedule_urlpatterns)),
    path("api/qr/", include(qr_urlpatterns)),
    path("api/guests/", include("apps.guests.urls")),
    path("api/games/", include("apps.games.urls")),
    path("api/memories/", include("apps.memories.urls")),
    path("api/gallery/", include("apps.gallery.urls")),
    path("api/guestbook/", include(guestbook_urlpatterns)),
    path("api/wishes/", include(wish_urlpatterns)),
    path("api/predictions/", include(prediction_urlpatterns)),
    path("api/approvals/", Approvals.as_view(), name="approvals"),
    path("api/approvals/<str:kind>/<int:pk>/", ApprovalDecision.as_view(), name="approval-decision"),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
