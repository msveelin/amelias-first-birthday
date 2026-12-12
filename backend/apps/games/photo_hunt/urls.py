"""Photo hunt routes. Mounted under `/api/games/photo-hunt/` (SRS 8.1)."""
from django.urls import path

from .views import Board, Entries, EntryDetail, EntryReview, Mine, MissionDetail, Missions

urlpatterns = [
    path("missions/", Missions.as_view(), name="hunt-missions"),
    path("missions/<int:pk>/", MissionDetail.as_view(), name="hunt-mission-detail"),
    path("board/", Board.as_view(), name="hunt-board"),
    path("mine/", Mine.as_view(), name="hunt-mine"),
    path("entries/", Entries.as_view(), name="hunt-entries"),
    path("entries/<int:pk>/", EntryDetail.as_view(), name="hunt-entry-detail"),
    path("entries/<int:pk>/review/", EntryReview.as_view(), name="hunt-entry-review"),
]
