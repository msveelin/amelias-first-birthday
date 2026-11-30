"""Game routes. One include per game, in SRS delivery order."""
from django.urls import include, path

urlpatterns = [
    path("nappy-dash/", include("apps.games.nappy_dash.urls")),
]
