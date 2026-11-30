"""
The session socket (SRS 8.2).

These tests exist for one reason: the TV is on the party's wifi, the socket is
open to listeners by design, and nothing in the protocol itself stops a guest's
phone from sending `timer.reset` to the big screen. That has to be proved, not
assumed.

Each test is one coroutine, so every communicator in it shares one event loop.
Spreading `async_to_sync` over separate calls gives each its own loop and the
sockets die between statements.
"""
from asgiref.sync import sync_to_async
from channels.testing import WebsocketCommunicator
from django.contrib.auth import get_user_model
from django.test import TransactionTestCase
from rest_framework_simplejwt.tokens import RefreshToken

from config.asgi import application

User = get_user_model()
URL = "/ws/session/nappy-dash/"


class SessionSocketTests(TransactionTestCase):
    def setUp(self):
        self.host_admin = User.objects.create_user(email="host@invalid.test", password="x")
        self.token = str(RefreshToken.for_user(self.host_admin).access_token)
        self.open: list[WebsocketCommunicator] = []

    async def join(self, url: str = URL) -> WebsocketCommunicator:
        communicator = WebsocketCommunicator(application, url)
        connected, _ = await communicator.connect()
        self.assertTrue(connected, "the socket refused a listener")
        self.open.append(communicator)
        return communicator

    async def close_all(self) -> None:
        for communicator in self.open:
            await communicator.disconnect()

    def deactivate_the_admin(self) -> None:
        self.host_admin.is_active = False
        self.host_admin.save()

    async def host(self) -> WebsocketCommunicator:
        """A connection that has proved it is an admin."""
        communicator = await self.join()
        await communicator.send_json_to({"type": "host.auth", "token": self.token})
        self.assertEqual((await communicator.receive_json_from())["type"], "host.accepted")
        return communicator

    # -- who may drive a session ------------------------------------------
    async def test_a_listener_cannot_run_the_timer(self):
        """A guest's phone on the wifi must not be able to touch the TV."""
        tv = await self.join()
        intruder = await self.join()

        await intruder.send_json_to({"type": "timer.started", "base_ms": 0})

        self.assertEqual(
            await intruder.receive_json_from(), {"type": "error", "detail": "not_the_host"}
        )
        self.assertTrue(await tv.receive_nothing(), "the TV heard an unauthorised action")
        await self.close_all()

    async def test_a_bad_token_does_not_make_you_the_host(self):
        intruder = await self.join()

        await intruder.send_json_to({"type": "host.auth", "token": "not-a-token"})

        self.assertEqual(
            await intruder.receive_json_from(), {"type": "error", "detail": "host_auth_failed"}
        )
        await self.close_all()

    async def test_a_signed_in_admin_may_drive_the_session(self):
        tv = await self.join()
        host = await self.host()

        await host.send_json_to({"type": "timer.started", "base_ms": 0})

        self.assertEqual(await tv.receive_json_from(), {"type": "timer.started", "base_ms": 0})
        await self.close_all()

    async def test_a_disabled_account_loses_the_session(self):
        """Taking an admin away has to take their control of the TV with it."""
        await sync_to_async(self.deactivate_the_admin)()
        stale = await self.join()

        await stale.send_json_to({"type": "host.auth", "token": self.token})

        self.assertEqual(
            await stale.receive_json_from(), {"type": "error", "detail": "host_auth_failed"}
        )
        await self.close_all()

    # -- the protocol itself ----------------------------------------------
    async def test_an_unknown_message_is_refused(self):
        listener = await self.join()

        await listener.send_json_to({"type": "drop.the.cake"})

        self.assertEqual(
            await listener.receive_json_from(),
            {"type": "error", "detail": "unknown_message_type"},
        )
        await self.close_all()

    async def test_a_screen_does_not_hear_its_own_messages(self):
        """Otherwise the host answers its own state requests, forever."""
        host = await self.host()

        await host.send_json_to({"type": "timer.reset"})

        self.assertTrue(await host.receive_nothing())
        await self.close_all()

    async def test_a_tv_that_reconnects_can_ask_the_host_what_is_going_on(self):
        host = await self.host()
        tv = await self.join()

        await tv.send_json_to({"type": "state.request"})

        self.assertEqual(await host.receive_json_from(), {"type": "state.request"})
        await self.close_all()

    # -- the charades prompt ----------------------------------------------
    async def test_a_prompt_never_crosses_the_tv_socket(self):
        """
        The design says the prompt never appears on the TV. A template cannot
        promise that — anyone could read it out of the traffic — so it has to
        not arrive.
        """
        host = await self.host()
        tv = await self.join()
        phone = await self.join()
        await phone.send_json_to({"type": "performer.claim", "name": "Daudi"})
        self.assertEqual((await phone.receive_json_from())["type"], "performer.accepted")
        self.assertEqual(await host.receive_json_from(), {"type": "performer.claimed", "name": "Daudi"})
        self.assertEqual(await tv.receive_json_from(), {"type": "performer.claimed", "name": "Daudi"})

        await host.send_json_to({"type": "prompt.sent", "text_en": "Changing a nappy in the dark"})

        self.assertEqual(
            await phone.receive_json_from(),
            {"type": "prompt.sent", "text_en": "Changing a nappy in the dark"},
        )
        self.assertTrue(await tv.receive_nothing(), "the prompt reached the TV")
        await self.close_all()

    async def test_a_phone_that_has_not_claimed_gets_no_prompt(self):
        host = await self.host()
        bystander = await self.join()

        await host.send_json_to({"type": "prompt.sent", "text_en": "A giraffe"})

        self.assertTrue(await bystander.receive_nothing())
        await self.close_all()

    async def test_only_one_phone_holds_the_prompts(self):
        """A second claim takes the role rather than listening in alongside."""
        host = await self.host()
        first = await self.join()
        await first.send_json_to({"type": "performer.claim", "name": "Daudi"})
        await first.receive_json_from()
        await host.receive_json_from()
        second = await self.join()
        await second.send_json_to({"type": "performer.claim", "name": "Grace"})
        await second.receive_json_from()
        await first.receive_json_from()  # first hears that Grace has claimed
        await host.receive_json_from()

        await host.send_json_to({"type": "prompt.sent", "text_en": "An elephant"})

        self.assertEqual(
            await second.receive_json_from(), {"type": "prompt.sent", "text_en": "An elephant"}
        )
        self.assertTrue(await first.receive_nothing(), "the old performer still had the prompts")
        await self.close_all()

    async def test_a_listener_cannot_send_a_prompt(self):
        tv = await self.join()
        intruder = await self.join()

        await intruder.send_json_to({"type": "prompt.sent", "text_en": "Nonsense"})

        self.assertEqual(
            await intruder.receive_json_from(), {"type": "error", "detail": "not_the_host"}
        )
        self.assertTrue(await tv.receive_nothing())
        await self.close_all()

    async def test_the_host_hears_who_is_holding_the_phone(self):
        """How a guest grabbing the prompts gives themselves away."""
        host = await self.host()
        phone = await self.join()

        await phone.send_json_to({"type": "performer.claim", "name": "Uncle Baraka"})
        await phone.receive_json_from()

        self.assertEqual(
            await host.receive_json_from(),
            {"type": "performer.claimed", "name": "Uncle Baraka"},
        )
        await self.close_all()

    # -- a team's guess ----------------------------------------------------
    async def test_a_team_phone_may_send_a_guess_without_being_the_host(self):
        host = await self.host()
        phone = await self.join()

        await phone.send_json_to(
            {"type": "guess.sent", "team_name": "Cherries", "title": "Malaika"}
        )

        self.assertEqual(
            await host.receive_json_from(),
            {"type": "guess.sent", "team_name": "Cherries", "title": "Malaika"},
        )
        await self.close_all()

    async def test_a_phone_still_cannot_drive_the_game(self):
        """Sending a guess is not the same as being trusted with the controls."""
        phone = await self.join()

        await phone.send_json_to({"type": "score.changed", "teams": []})

        self.assertEqual(
            await phone.receive_json_from(), {"type": "error", "detail": "not_the_host"}
        )
        await self.close_all()

    async def test_two_games_running_at_once_do_not_hear_each_other(self):
        nappy = await self.join()
        charades = await self.join("/ws/session/charades/")

        await nappy.send_json_to({"type": "state.request"})

        self.assertTrue(await charades.receive_nothing())
        await self.close_all()
