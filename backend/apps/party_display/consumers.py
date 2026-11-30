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

**A charades prompt must not cross the TV's socket at all.** "The prompt never
appears on the TV" is not something a TV template can promise: anyone could
read it out of the traffic. So the performer's phone claims the role and joins a
second group of its own, and the host's `prompt.sent` is delivered to that
group alone. Nothing else in the session ever receives it.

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

#: Host messages delivered to the performer's phone and to nothing else.
PERFORMER_ONLY_TYPES = {"prompt.sent"}

#: What a listener may send: "I have just connected, what is going on?", "I am
#: the one acting" from the performer's phone in Charades, and a team's answer
#: in Guess That Song.
#:
#: A guess is broadcast to the group rather than addressed to the host, which
#: is fine: it is the team's own answer, and the TV shows who has answered
#: without showing what they said. What a guess is worth is decided by the host
#: over HTTP, so nothing a phone sends here can score a point.
LISTENER_MESSAGE_TYPES = {"state.request", "performer.claim", "guess.sent"}

#: session id -> the channel currently holding the performer role.
#:
#: Module state, which is only sound because one process runs this party — the
#: same assumption the in-memory channel layer already makes (see
#: docs/architecture/0005-party-sync.md). A second worker would need this in
#: the channel layer instead.
_performers: dict[str, str] = {}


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
        self.performer_group = f"session.{self.session_id}.performer"
        self.is_host = False
        self.is_performer = False
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)
        if self.is_performer:
            await self.channel_layer.group_discard(self.performer_group, self.channel_name)
            if _performers.get(self.session_id) == self.channel_name:
                _performers.pop(self.session_id, None)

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

        if message_type == "performer.claim":
            await self.take_the_performer_role(content.get("name") or "")
            return

        if message_type in LISTENER_MESSAGE_TYPES:
            await self.broadcast(content)
            return

        if message_type not in HOST_MESSAGE_TYPES and message_type not in PERFORMER_ONLY_TYPES:
            await self.send_json({"type": "error", "detail": "unknown_message_type"})
            return

        if not self.is_host:
            await self.send_json({"type": "error", "detail": "not_the_host"})
            return

        if message_type in PERFORMER_ONLY_TYPES:
            await self.channel_layer.group_send(
                self.performer_group,
                {"type": "session.broadcast", "payload": content, "sender": self.channel_name},
            )
            return

        await self.broadcast(content)

    async def take_the_performer_role(self, name: str) -> None:
        """
        Hand this connection the prompts, and take them off whoever had them.

        Only one phone holds the role, so a second phone claiming it takes it
        away rather than quietly listening in alongside. The host screen shows
        the claimed name, which is what makes that visible: a guest who grabs
        the prompts also puts their own name on the host's screen.
        """
        previous = _performers.get(self.session_id)
        if previous is not None and previous != self.channel_name:
            await self.channel_layer.group_discard(self.performer_group, previous)

        _performers[self.session_id] = self.channel_name
        self.is_performer = True
        await self.channel_layer.group_add(self.performer_group, self.channel_name)
        # The claimer is told directly, because a broadcast never comes back to
        # its sender and a phone should not have to assume it worked.
        await self.send_json({"type": "performer.accepted", "name": name})
        await self.broadcast({"type": "performer.claimed", "name": name})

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
