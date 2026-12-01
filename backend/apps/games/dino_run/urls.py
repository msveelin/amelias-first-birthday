"""Berry Dino Run routes. Mounted under `/api/games/dino-run/` (SRS 8.1)."""
from django.urls import path

from .views import Rules, ScoreDetail, Scores

urlpatterns = [
    path("rules/", Rules.as_view(), name="dino-rules"),
    path("scores/", Scores.as_view(), name="dino-scores"),
    path("scores/<int:pk>/", ScoreDetail.as_view(), name="dino-score-detail"),
]
