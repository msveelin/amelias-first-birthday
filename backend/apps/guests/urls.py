"""Guest routes. Mounted under `/api/guests/` by config.urls (SRS 8.1)."""
from django.urls import path

from .views import GuestDetail, GuestList

urlpatterns = [
    path("", GuestList.as_view(), name="guest-list"),
    path("<int:pk>/", GuestDetail.as_view(), name="guest-detail"),
]
