"""
The session consumer.

The host controls, the TV display and (in Charades and Guess That Song) the
players' phones all join one group named after the session. The host sends
actions; everything else listens. A TV that reconnects asks for the current
state, so a refresh mid-game recovers (SRS 8.2).
"""
import json

from channels.generic.websocket import AsyncJsonWebsocketConsumer

# the message types the group carries (SRS 8.2)
MESSAGE_TYPES = {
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


class SessionConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        self.session_id = self.scope["url_route"]["kwargs"]["session_id"]
        self.group_name = f"session.{self.session_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive_json(self, content, **kwargs):
        message_type = content.get("type")
        if message_type not in MESSAGE_TYPES:
            await self.send_json({"type": "error", "detail": "unknown_message_type"})
            return
        await self.channel_layer.group_send(
            self.group_name, {"type": "session.broadcast", "payload": content}
        )

    async def session_broadcast(self, event):
        await self.send_json(event["payload"])
