"""Event routes. Mounted under `/api/` by config.urls (SRS 8.1)."""
from django.urls import path

from .views import EventDetail, QrCode, ScheduleItemDetail, ScheduleList

event_urlpatterns = [path("", EventDetail.as_view(), name="event-detail")]

schedule_urlpatterns = [
    path("", ScheduleList.as_view(), name="schedule-list"),
    path("<int:pk>/", ScheduleItemDetail.as_view(), name="schedule-detail"),
]

qr_urlpatterns = [path("<slug:target>.svg", QrCode.as_view(), name="qr-code")]
