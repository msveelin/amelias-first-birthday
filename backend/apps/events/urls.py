"""Event routes. Mounted at `/api/event/` by config.urls (SRS 8.1)."""
from django.urls import path

from .views import EventDetail

urlpatterns = [path("", EventDetail.as_view(), name="event-detail")]
