"""Heads Up routes. Mounted under `/api/games/heads-up/` (SRS 8.1)."""
from django.urls import path

from .views import Categories, Deck, Rules, ScoreDetail, Scores, WordDetail, Words

urlpatterns = [
    path("rules/", Rules.as_view(), name="headsup-rules"),
    path("categories/", Categories.as_view(), name="headsup-categories"),
    path("deck/", Deck.as_view(), name="headsup-deck"),
    path("words/", Words.as_view(), name="headsup-words"),
    path("words/<int:pk>/", WordDetail.as_view(), name="headsup-word-detail"),
    path("scores/", Scores.as_view(), name="headsup-scores"),
    path("scores/<int:pk>/", ScoreDetail.as_view(), name="headsup-score-detail"),
]
