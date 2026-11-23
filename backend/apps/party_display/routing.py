"""WebSocket routes: one channel group per party-game session (SRS 8.2)."""
from django.urls import re_path

from . import consumers

websocket_urlpatterns = [
    re_path(r"^ws/session/(?P<session_id>[0-9a-zA-Z-]+)/$", consumers.SessionConsumer.as_asgi()),
]
