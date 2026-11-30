"""Nappy Dash: the leaderboard and the recorded attempts (FR-H2)."""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import NappyAttempt

User = get_user_model()

BOARD = reverse("nappy-leaderboard")
ATTEMPTS = reverse("nappy-attempts")


class LeaderboardTests(APITestCase):
    def test_the_tv_may_read_the_board_without_signing_in(self):
        """A TV window holds no token; it still has to render the board."""
        res = self.client.get(BOARD)

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["board"], [])
        self.assertIsNone(res.data["fastest"])

    def test_rows_are_ranked_fastest_first(self):
        NappyAttempt.objects.create(changer_name="Mama Amina", elapsed_ms=41900)
        NappyAttempt.objects.create(changer_name="Baba Joh", elapsed_ms=38040)

        board = self.client.get(BOARD).data

        self.assertEqual([row["rank"] for row in board["board"]], [1, 2])
        self.assertEqual(board["board"][0]["changer_name"], "Baba Joh")
        self.assertEqual(board["fastest"]["changer_name"], "Baba Joh")

    def test_a_changer_appears_once_with_their_best_time(self):
        """A second, slower go must not push a good run off the board."""
        NappyAttempt.objects.create(changer_name="Baba Joh", elapsed_ms=38040)
        NappyAttempt.objects.create(changer_name="Baba Joh", elapsed_ms=52110)

        board = self.client.get(BOARD).data["board"]

        self.assertEqual(len(board), 1)
        self.assertEqual(board[0]["elapsed_ms"], 38040)
        self.assertEqual(NappyAttempt.objects.count(), 2, "both attempts are still on record")

    def test_the_same_name_typed_differently_is_one_changer(self):
        NappyAttempt.objects.create(changer_name="Baba  Joh", elapsed_ms=38040)
        NappyAttempt.objects.create(changer_name="baba joh", elapsed_ms=41000)

        self.assertEqual(len(self.client.get(BOARD).data["board"]), 1)


class RecordingTests(APITestCase):
    def setUp(self):
        self.host = User.objects.create_user(email="host@invalid.test", password="x")

    def test_a_guest_cannot_record_an_attempt(self):
        res = self.client.post(ATTEMPTS, {"changer_name": "Nobody", "elapsed_ms": 1000})

        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(NappyAttempt.objects.count(), 0)

    def test_recording_answers_with_the_attempt_and_the_new_board(self):
        """One request, so the host screen cannot show a time the board disagrees with."""
        self.client.force_authenticate(self.host)

        res = self.client.post(ATTEMPTS, {"changer_name": "Auntie Neema", "elapsed_ms": 36500})

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["attempt"]["elapsed_ms"], 36500)
        self.assertEqual(res.data["board"][0]["changer_name"], "Auntie Neema")
        self.assertEqual(res.data["fastest"]["rank"], 1)

    def test_the_hosting_admin_is_kept_on_the_attempt(self):
        self.client.force_authenticate(self.host)

        self.client.post(ATTEMPTS, {"changer_name": "Grace", "elapsed_ms": 40000})

        self.assertEqual(NappyAttempt.objects.get().recorded_by, self.host)

    def test_a_stopwatch_that_never_ran_is_refused(self):
        self.client.force_authenticate(self.host)

        res = self.client.post(ATTEMPTS, {"changer_name": "Grace", "elapsed_ms": 0})

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "no_time")

    def test_a_stopwatch_left_running_is_refused(self):
        self.client.force_authenticate(self.host)

        res = self.client.post(ATTEMPTS, {"changer_name": "Grace", "elapsed_ms": 4 * 60 * 60 * 1000})

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "time_too_long")

    def test_an_attempt_with_no_name_is_refused(self):
        self.client.force_authenticate(self.host)

        res = self.client.post(ATTEMPTS, {"changer_name": "   ", "elapsed_ms": 30000})

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "name_missing")

    def test_a_mistaken_attempt_can_be_undone(self):
        """Stop gets pressed by accident; a wrong time on the TV is worse than none."""
        self.client.force_authenticate(self.host)
        attempt = NappyAttempt.objects.create(changer_name="Grace", elapsed_ms=40000)

        res = self.client.delete(reverse("nappy-attempt-detail", args=[attempt.pk]))

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["board"], [])
        self.assertEqual(NappyAttempt.objects.count(), 0)

    def test_only_an_admin_may_read_the_history(self):
        NappyAttempt.objects.create(changer_name="Grace", elapsed_ms=40000)

        self.assertEqual(self.client.get(ATTEMPTS).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(self.host)
        self.assertEqual(len(self.client.get(ATTEMPTS).data), 1)
