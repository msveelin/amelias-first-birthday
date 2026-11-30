"""Strawberry Charades: teams, prompts and the scoreboard (FR-H3)."""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from ..models import Team
from .models import CharadesPrompt, CharadesRound

User = get_user_model()

TEAMS = reverse("teams")
DRAW = reverse("charades-draw")
ROUNDS = reverse("charades-rounds")
SCOREBOARD = reverse("charades-scoreboard")
CATEGORIES = reverse("charades-categories")


class TeamTests(APITestCase):
    def test_the_tv_may_read_the_scoreboard_without_signing_in(self):
        res = self.client.get(SCOREBOARD)

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual([team["name"] for team in res.data["teams"]], ["Strawberries", "Daisies", "Cherries"])
        self.assertEqual([team["score"] for team in res.data["teams"]], [0, 0, 0])

    def test_a_guest_cannot_rename_a_team(self):
        team = Team.objects.first()

        res = self.client.patch(reverse("team-detail", args=[team.pk]), {"name": "Mine now"})

        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_an_admin_may_rename_a_team(self):
        self.client.force_authenticate(User.objects.create_user(email="a@b.c", password="x"))
        team = Team.objects.first()

        res = self.client.patch(reverse("team-detail", args=[team.pk]), {"name": "  Berry  Crew "})

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        team.refresh_from_db()
        self.assertEqual(team.name, "Berry Crew")

    def test_two_teams_cannot_share_a_name(self):
        self.client.force_authenticate(User.objects.create_user(email="a@b.c", password="x"))

        res = self.client.post(TEAMS, {"name": "daisies"})

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "duplicate_team")


class PromptTests(APITestCase):
    def setUp(self):
        self.host = User.objects.create_user(email="host@invalid.test", password="x")

    def test_a_guest_cannot_draw_a_prompt(self):
        """The whole point of the game is that only the performer sees it."""
        res = self.client.get(DRAW, {"category": "animals", "difficulty": "easy"})

        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_drawing_gives_a_prompt_in_both_languages(self):
        self.client.force_authenticate(self.host)

        res = self.client.get(DRAW, {"category": "animals", "difficulty": "easy"})

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["category"], "animals")
        self.assertEqual(res.data["difficulty"], "easy")
        self.assertTrue(res.data["text_en"])
        self.assertTrue(res.data["text_sw"])

    def test_a_drawn_prompt_is_never_cached(self):
        self.client.force_authenticate(self.host)

        res = self.client.get(DRAW, {"category": "animals", "difficulty": "easy"})

        self.assertEqual(res["Cache-Control"], "no-store")

    def test_an_unknown_category_is_refused(self):
        self.client.force_authenticate(self.host)

        res = self.client.get(DRAW, {"category": "gossip", "difficulty": "easy"})

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "unknown_category")

    def test_an_empty_category_is_refused_rather_than_guessed_at(self):
        self.client.force_authenticate(self.host)
        CharadesPrompt.objects.filter(category="animals", difficulty="hard").delete()

        res = self.client.get(DRAW, {"category": "animals", "difficulty": "hard"})

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "no_prompts")

    def test_a_prompt_already_used_is_not_drawn_again(self):
        """Acting the same thing twice in one party is the whole risk here."""
        team = Team.objects.first()
        pool = list(CharadesPrompt.objects.filter(category="animals", difficulty="easy"))
        for prompt in pool[:-1]:
            CharadesRound.objects.create(
                team=team, prompt=prompt, outcome=CharadesRound.Outcome.CORRECT, points=1
            )

        drawn = CharadesPrompt.draw("animals", "easy")

        self.assertEqual(drawn, pool[-1])

    def test_once_the_pile_is_empty_it_starts_again(self):
        """A party must not stop dead because a category ran out."""
        team = Team.objects.first()
        for prompt in CharadesPrompt.objects.filter(category="animals", difficulty="easy"):
            CharadesRound.objects.create(
                team=team, prompt=prompt, outcome=CharadesRound.Outcome.CORRECT, points=1
            )

        self.assertIsNotNone(CharadesPrompt.draw("animals", "easy"))

    def test_the_categories_say_how_much_is_left_in_each(self):
        self.client.force_authenticate(self.host)

        res = self.client.get(CATEGORIES)

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 9)
        animals = next(row for row in res.data if row["code"] == "animals")
        self.assertEqual(animals["counts"], {"easy": 2, "medium": 3, "hard": 2})


class RoundTests(APITestCase):
    def setUp(self):
        self.host = User.objects.create_user(email="host@invalid.test", password="x")
        self.team = Team.objects.get(name="Strawberries")
        self.prompt = CharadesPrompt.objects.first()

    def record(self, outcome: str, seconds: int = 18):
        return self.client.post(
            ROUNDS,
            {
                "team": self.team.pk,
                "prompt": self.prompt.pk,
                "performer_name": "Daudi",
                "outcome": outcome,
                "seconds": seconds,
            },
        )

    def test_a_guest_cannot_award_a_point(self):
        res = self.record("correct")

        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(CharadesRound.objects.count(), 0)

    def test_a_guess_scores_one_and_answers_with_the_scoreboard(self):
        self.client.force_authenticate(self.host)

        res = self.record("correct")

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["round"]["points"], 1)
        scores = {team["name"]: team["score"] for team in res.data["teams"]}
        self.assertEqual(scores["Strawberries"], 1)
        self.assertEqual(scores["Daisies"], 0)

    def test_a_miss_a_skip_and_a_timeout_score_nothing(self):
        self.client.force_authenticate(self.host)

        for outcome in ("incorrect", "skipped", "timed_out"):
            with self.subTest(outcome=outcome):
                res = self.record(outcome)
                self.assertEqual(res.data["round"]["points"], 0)

        self.assertEqual(Team.objects.get(pk=self.team.pk).charades_rounds.count(), 3)
        self.assertEqual(
            {team["name"]: team["score"] for team in self.client.get(SCOREBOARD).data["teams"]}[
                "Strawberries"
            ],
            0,
        )

    def test_the_host_screen_cannot_choose_its_own_points(self):
        """Points come from the outcome, so a tampered request changes nothing."""
        self.client.force_authenticate(self.host)

        res = self.client.post(
            ROUNDS,
            {
                "team": self.team.pk,
                "prompt": self.prompt.pk,
                "outcome": "incorrect",
                "seconds": 5,
                "points": 99,
            },
        )

        self.assertEqual(res.data["round"]["points"], 0)

    def test_an_unknown_outcome_is_refused(self):
        self.client.force_authenticate(self.host)

        res = self.record("brilliant")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_a_round_awarded_by_mistake_can_be_undone(self):
        self.client.force_authenticate(self.host)
        recorded = self.record("correct").data["round"]["id"]

        res = self.client.delete(reverse("charades-round-detail", args=[recorded]))

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual({t["name"]: t["score"] for t in res.data["teams"]}["Strawberries"], 0)
        self.assertEqual(CharadesRound.objects.count(), 0)

    def test_a_deleted_team_takes_its_rounds_with_it(self):
        """Otherwise the scoreboard keeps a total nobody can account for."""
        self.client.force_authenticate(self.host)
        self.record("correct")

        self.team.delete()

        self.assertEqual(CharadesRound.objects.count(), 0)

    def test_only_an_admin_may_read_the_round_history(self):
        self.assertEqual(self.client.get(ROUNDS).status_code, status.HTTP_401_UNAUTHORIZED)
