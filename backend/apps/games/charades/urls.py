"""Charades routes. Mounted under `/api/games/charades/` (SRS 8.1)."""
from django.urls import path

from .views import Categories, Draw, PromptDetail, Prompts, RoundDetail, Rounds

urlpatterns = [
    path("categories/", Categories.as_view(), name="charades-categories"),
    path("draw/", Draw.as_view(), name="charades-draw"),
    path("prompts/", Prompts.as_view(), name="charades-prompts"),
    path("prompts/<int:pk>/", PromptDetail.as_view(), name="charades-prompt-detail"),
    path("rounds/", Rounds.as_view(), name="charades-rounds"),
    path("rounds/<int:pk>/", RoundDetail.as_view(), name="charades-round-detail"),
]
