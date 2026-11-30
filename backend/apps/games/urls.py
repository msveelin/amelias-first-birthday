"""Game routes. One include per game, in SRS delivery order."""
from django.urls import include, path

from .charades.views import TeamDetail, Teams

urlpatterns = [
    # Teams are shared: Charades scores by team and so will the photo hunt.
    path("teams/", Teams.as_view(), name="teams"),
    path("teams/<int:pk>/", TeamDetail.as_view(), name="team-detail"),
    path("nappy-dash/", include("apps.games.nappy_dash.urls")),
    path("charades/", include("apps.games.charades.urls")),
]
