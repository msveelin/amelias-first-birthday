"""
The session consumer.

The host controls, the TV display and (in Charades and Guess That Song) the
players' phones all join one group named after the session. The host sends
actions; everything else listens. A TV that reconnects asks for the current
state, so a refresh mid-game recovers (SRS 8.2).

**Only a signed-in admin may drive a session.** The group is public to listen
to — a TV window is just a browser and should not have to hold a token to show
names and times — but anyone on the party's wifi could otherwise open this
socket and start the countdown or wipe the leaderboard on the big screen. So a
connection has to prove itself with `host.auth` before any action is accepted.

The token travels in a message rather than in the URL, because a query string
is the one part of a request that ends up in logs and in `Referer` headers.

No game state is kept here. The host device holds the clock (NFR-5), and the
channel layer is in memory in one process, so a server restart mid-party would
lose anything stored here anyway. State a screen must survive a refresh with
either comes from the database over HTTP, or from the host answering
`state.request`.
"""
from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer

#: Actions only the host may send (SRS 8.2).
HOST_MESSAGE_TYPES = {
    "countdown.started",
    "timer.started",
    "timer.paused",
    "timer.reset",
    "timer.stopped",
    "result.recorded",
    "score.changed",
    "leaderboard.updated",
    "round.changed",
    "answer.revealed",
    "state.sync",
}

#: What a listener may send: "I have just connected, what is going on?"
LISTENER_MESSAGE_TYPES = {"state.request"}


@database_sync_to_async
def _admin_for(token: str):
    """The admin a token belongs to, or None. Rejects expired and disabled accounts."""
    from rest_framework.exceptions import AuthenticationFailed
    from rest_framework_simplejwt.authentication import JWTAuthentication
    from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

    authentication = JWTAuthentication()
    try:
        return authentication.get_user(authentication.get_validated_token(token))
    except (InvalidToken, TokenError, KeyError):
        return None
    except AuthenticationFailed:
        # A signature that checks out but an account that is gone or switched
        # off. Taking an admin away takes their hold on the TV with it.
        return None


class SessionConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        self.session_id = self.scope["url_route"]["kwargs"]["session_id"]
        self.group_name = f"session.{self.session_id}"
        self.is_host = False
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive_json(self, content, **kwargs):
        message_type = content.get("type")

        if message_type == "host.auth":
            admin = await _admin_for(content.get("token") or "")
            if admin is None:
                await self.send_json({"type": "error", "detail": "host_auth_failed"})
                return
            self.is_host = True
            await self.send_json({"type": "host.accepted", "admin": admin.get_short_name()})
            return

        if message_type in LISTENER_MESSAGE_TYPES:
            await self.broadcast(content)
            return

        if message_type not in HOST_MESSAGE_TYPES:
            await self.send_json({"type": "error", "detail": "unknown_message_type"})
            return

        if not self.is_host:
            await self.send_json({"type": "error", "detail": "not_the_host"})
            return

        await self.broadcast(content)

    async def broadcast(self, content):
        await self.channel_layer.group_send(
            self.group_name,
            {"type": "session.broadcast", "payload": content, "sender": self.channel_name},
        )

    async def session_broadcast(self, event):
        # Not back to whoever sent it: the sender already knows, and a host
        # that heard its own actions would answer its own state requests.
        if event.get("sender") == self.channel_name:
            return
        await self.send_json(event["payload"])
