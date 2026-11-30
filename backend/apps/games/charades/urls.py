"""Charades routes. Mounted under `/api/games/charades/` (SRS 8.1)."""
from django.urls import path

from .views import Categories, Draw, RoundDetail, Rounds, Scoreboard

urlpatterns = [
    path("categories/", Categories.as_view(), name="charades-categories"),
    path("draw/", Draw.as_view(), name="charades-draw"),
    path("rounds/", Rounds.as_view(), name="charades-rounds"),
    path("rounds/<int:pk>/", RoundDetail.as_view(), name="charades-round-detail"),
    path("scoreboard/", Scoreboard.as_view(), name="charades-scoreboard"),
]
