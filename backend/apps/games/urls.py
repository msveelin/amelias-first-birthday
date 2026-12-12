"""Game routes. One include per game, in SRS delivery order."""
from django.urls import include, path

from .charades.views import TeamDetail, Teams
from .guess_that_song.views import Scoreboard

urlpatterns = [
    # Shared across games: teams, and the one scoreboard they all add to.
    path("teams/", Teams.as_view(), name="teams"),
    path("teams/<int:pk>/", TeamDetail.as_view(), name="team-detail"),
    path("scoreboard/", Scoreboard.as_view(), name="scoreboard"),
    path("nappy-dash/", include("apps.games.nappy_dash.urls")),
    path("charades/", include("apps.games.charades.urls")),
    path("songs/", include("apps.games.guess_that_song.urls")),
    path("berry-match/", include("apps.games.berry_match.urls")),
    path("dino-run/", include("apps.games.dino_run.urls")),
    path("photo-hunt/", include("apps.games.photo_hunt.urls")),
    path("heads-up/", include("apps.games.heads_up.urls")),
]
