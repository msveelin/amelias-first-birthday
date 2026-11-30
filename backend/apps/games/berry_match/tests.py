"""Berry Match: the levels, and the scores a phone sends in (SRS step 7)."""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import BerryMatchLevel, BerryMatchScore

User = get_user_model()

LEVELS = reverse("berry-levels")
SCORES = reverse("berry-scores")


class LevelTests(APITestCase):
    def test_a_guests_phone_may_read_the_levels_without_signing_in(self):
        """
        The arcade is played on a guest's own phone, which holds no token.

        Unlike the song playlist these are not the answers to anything: the
        goal and the number of moves are printed on the screen the player is
        looking at.
        """
        res = self.client.get(LEVELS)

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual([row["number"] for row in res.data], [1, 2, 3, 4, 5])
        self.assertEqual(res.data[0]["goal"], 500)
        self.assertEqual(res.data[0]["moves"], 18)

    def test_a_guest_may_not_change_a_level(self):
        res = self.client.patch(
            reverse("berry-level-detail", args=[BerryMatchLevel.objects.first().pk]),
            {"goal": 1},
            format="json",
        )

        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_a_level_of_two_kinds_is_refused_with_a_code(self):
        """Two kinds on a 6x7 board is a board that matches itself."""
        self.client.force_authenticate(User.objects.create_user(email="a@invalid.test", password="x"))

        res = self.client.patch(
            reverse("berry-level-detail", args=[BerryMatchLevel.objects.first().pk]),
            {"kinds": 2},
            format="json",
        )

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "kinds_out_of_range")


class ScoreTests(APITestCase):
    def setUp(self):
        self.level = BerryMatchLevel.objects.get(number=1)

    def run_payload(self, **overrides):
        return {
            "player_name": "Neema",
            "level": self.level.pk,
            "score": 540,
            "moves_used": 17,
            "reached_goal": True,
            **overrides,
        }

    def test_a_phone_saves_a_score_without_signing_in(self):
        res = self.client.post(SCORES, self.run_payload(), format="json")

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["score"]["score"], 540)
        self.assertEqual(res.data["score"]["level_number"], 1)

    def test_saving_answers_with_the_board_the_run_landed_on(self):
        """
        The results sheet shows the score and the board together.

        Two requests could disagree about where the run placed, and the player
        is looking at both numbers at once.
        """
        BerryMatchScore.objects.create(
            player_name="Baraka", level=self.level, score=700, moves_used=18, reached_goal=True
        )

        board = self.client.post(SCORES, self.run_payload(), format="json").data["board"]

        self.assertEqual([row["player_name"] for row in board], ["Baraka", "Neema"])
        self.assertEqual([row["rank"] for row in board], [1, 2])

    def test_a_players_best_run_is_the_one_on_the_board(self):
        for score in (540, 120):
            BerryMatchScore.objects.create(
                player_name="Neema",
                level=self.level,
                score=score,
                moves_used=18,
                reached_goal=score >= self.level.goal,
            )

        board = self.client.get(SCORES).data["board"]

        self.assertEqual(len(board), 1)
        self.assertEqual(board[0]["score"], 540)
        self.assertEqual(BerryMatchScore.objects.count(), 2, "both runs are still on record")

    def test_the_same_name_typed_differently_is_one_player(self):
        BerryMatchScore.objects.create(
            player_name="Mama  Amina", level=self.level, score=500, moves_used=18, reached_goal=True
        )
        BerryMatchScore.objects.create(
            player_name="mama amina", level=self.level, score=300, moves_used=18, reached_goal=False
        )

        self.assertEqual(len(self.client.get(SCORES).data["board"]), 1)

    def test_the_board_can_be_asked_for_one_level(self):
        other = BerryMatchLevel.objects.get(number=2)
        BerryMatchScore.objects.create(
            player_name="Neema", level=self.level, score=500, moves_used=18, reached_goal=True
        )
        BerryMatchScore.objects.create(
            player_name="Baraka", level=other, score=900, moves_used=18, reached_goal=True
        )

        board = self.client.get(SCORES, {"level": 2}).data["board"]

        self.assertEqual([row["player_name"] for row in board], ["Baraka"])

    def test_a_nameless_score_is_refused_with_a_code(self):
        res = self.client.post(SCORES, self.run_payload(player_name="   "), format="json")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "name_missing")

    def test_more_moves_than_the_level_allows_is_refused(self):
        res = self.client.post(SCORES, self.run_payload(moves_used=40), format="json")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "too_many_moves")

    def test_an_impossible_score_is_refused(self):
        """
        No proof is possible here, so the check only throws out what cannot
        have happened — not what merely looks lucky.
        """
        res = self.client.post(SCORES, self.run_payload(score=2_000_000), format="json")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "score_impossible")

    def test_claiming_the_goal_with_too_few_points_is_refused(self):
        res = self.client.post(
            SCORES, self.run_payload(score=100, reached_goal=True), format="json"
        )

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "goal_not_reached")

    def test_a_guest_may_not_delete_a_score(self):
        row = BerryMatchScore.objects.create(
            player_name="Neema", level=self.level, score=500, moves_used=18, reached_goal=True
        )

        res = self.client.delete(reverse("berry-score-detail", args=[row.pk]))

        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertTrue(BerryMatchScore.objects.filter(pk=row.pk).exists())

    def test_an_admin_takes_a_score_off_the_board(self):
        """A name typed on a phone at a party is sometimes not a name."""
        self.client.force_authenticate(User.objects.create_user(email="a@invalid.test", password="x"))
        row = BerryMatchScore.objects.create(
            player_name="Neema", level=self.level, score=500, moves_used=18, reached_goal=True
        )

        res = self.client.delete(reverse("berry-score-detail", args=[row.pk]))

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["board"], [])
