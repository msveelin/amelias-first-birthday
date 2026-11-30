"""Berry Match routes. Mounted under `/api/games/berry-match/` (SRS 8.1)."""
from django.urls import path

from .views import LevelDetail, Levels, ScoreDetail, Scores

urlpatterns = [
    path("levels/", Levels.as_view(), name="berry-levels"),
    path("levels/<int:pk>/", LevelDetail.as_view(), name="berry-level-detail"),
    path("scores/", Scores.as_view(), name="berry-scores"),
    path("scores/<int:pk>/", ScoreDetail.as_view(), name="berry-score-detail"),
]
