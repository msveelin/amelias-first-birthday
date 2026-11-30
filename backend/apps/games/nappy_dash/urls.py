"""Nappy Dash routes. Mounted under `/api/games/nappy-dash/` (SRS 8.1)."""
from django.urls import path

from .views import AttemptDetail, Attempts, Leaderboard

urlpatterns = [
    path("leaderboard/", Leaderboard.as_view(), name="nappy-leaderboard"),
    path("attempts/", Attempts.as_view(), name="nappy-attempts"),
    path("attempts/<int:pk>/", AttemptDetail.as_view(), name="nappy-attempt-detail"),
]
