"""Memory timeline routes, mounted at `/api/memories/` (SRS 8.1)."""
from django.urls import path

from .views import MemoryDetail, Memories

urlpatterns = [
    path("", Memories.as_view(), name="memories"),
    path("<int:pk>/", MemoryDetail.as_view(), name="memory-detail"),
]
