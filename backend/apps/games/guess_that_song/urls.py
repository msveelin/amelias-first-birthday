"""Guess That Song routes. Mounted under `/api/games/songs/` (SRS 8.1)."""
from django.urls import path

from .views import EmbedCheck, Guesses, Judge, Rounds, SongDetail, Songs

urlpatterns = [
    path("", Songs.as_view(), name="songs"),
    path("rounds/", Rounds.as_view(), name="song-rounds"),
    path("guesses/", Guesses.as_view(), name="song-guesses"),
    path("guesses/<int:pk>/judge/", Judge.as_view(), name="song-guess-judge"),
    path("<int:pk>/", SongDetail.as_view(), name="song-detail"),
    path("<int:pk>/embed-check/", EmbedCheck.as_view(), name="song-embed-check"),
]
