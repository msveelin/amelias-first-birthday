"""Berry Dino Run: the rule the engine is handed, and the runs a phone sends in."""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from .models import (
    POINTS_PER_GOLDEN,
    POINTS_PER_METRE,
    POINTS_PER_STRAWBERRY,
    DinoRunScore,
    points_for,
    today_in_party_time as models_today,
)

User = get_user_model()

RULES = reverse("dino-rules")
SCORES = reverse("dino-scores")


def a_run(**changes) -> dict:
    """
    A run that adds up, which every test here starts from.

    1,004 metres with 23 strawberries and a golden one is the design's own
    game-over sheet: 1,284 points.
    """
    run = {
        "player_name": "Daudi",
        "distance": 1004,
        "strawberries": 23,
        "golden": 1,
        "ran_for_ms": 95_000,
        "ended_by": "mushroom",
    }
    run.update(changes)
    run.setdefault(
        "score", points_for(run["distance"], run["strawberries"], run["golden"])
    )
    return run


class RulesTests(APITestCase):
    def test_a_guests_phone_may_read_the_scoring_rule_without_signing_in(self):
        """
        The HUD counts the score up during the run, so the browser needs it.

        It is served rather than written into the engine so that there is one
        copy of the rule: the arithmetic the game does and the arithmetic this
        server checks cannot drift apart.
        """
        res = self.client.get(RULES)

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["points_per_metre"], POINTS_PER_METRE)
        self.assertEqual(res.data["points_per_strawberry"], POINTS_PER_STRAWBERRY)
        self.assertEqual(res.data["points_per_golden"], POINTS_PER_GOLDEN)
        self.assertGreater(res.data["top_speed"], res.data["start_speed"])

    def test_the_designs_game_over_sheet_adds_up(self):
        """1,004 m, 23 strawberries and one golden berry is the design's 1,284."""
        self.assertEqual(points_for(1004, 23, 1), 1284)


class SavingARunTests(APITestCase):
    def test_a_guest_may_save_a_run_with_no_token_and_gets_the_board_back(self):
        res = self.client.post(SCORES, a_run(), format="json")

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["score"]["score"], 1284)
        self.assertEqual(
            [(row["rank"], row["player_name"], row["score"]) for row in res.data["board"]],
            [(1, "Daudi", 1284)],
        )

    def test_the_sheet_is_told_the_days_best_run(self):
        """The design's "Best today 2,010 (Daudi)" line."""
        self.client.post(SCORES, a_run(player_name="Neema", distance=500), format="json")
        res = self.client.post(SCORES, a_run(player_name="Daudi"), format="json")

        self.assertEqual(res.data["best_today"], {"player_name": "Daudi", "score": 1284})

    def test_a_run_from_another_day_is_not_the_days_best(self):
        yesterday = DinoRunScore.objects.create(
            player_name="Asha", score=9_000, distance=9_000, ran_for_ms=600_000, ended_by="basket"
        )
        # auto_now_add writes the current time, so an older run has to be
        # pushed back afterwards.
        DinoRunScore.objects.filter(pk=yesterday.pk).update(
            recorded_at=timezone.now() - timedelta(days=2)
        )

        res = self.client.post(SCORES, a_run(), format="json")

        self.assertEqual(res.data["best_today"], {"player_name": "Daudi", "score": 1284})
        # It is still on the all-time board, and still at the top of it.
        self.assertEqual(res.data["board"][0]["player_name"], "Asha")

    def test_the_days_boundary_is_midnight_where_the_party_is(self):
        """
        The run that pins `today_in_party_time`.

        Written the obvious way — `recorded_at__date=localdate()` — this comes
        back empty on MariaDB with no timezone tables loaded, and silently: the
        day simply looks like a day nobody played. Both runs below sit on the
        far side of a UTC day boundary from the party's, so a filter that gets
        the zone wrong puts them in the wrong day.
        """
        start_of_day, tomorrow = models_today()
        just_after_midnight = DinoRunScore.objects.create(
            player_name="Asha", score=points_for(400, 0, 0), distance=400,
            ran_for_ms=60_000, ended_by="basket",
        )
        late_last_night = DinoRunScore.objects.create(
            player_name="Juma", score=points_for(5_000, 0, 0), distance=5_000,
            ran_for_ms=400_000, ended_by="basket",
        )
        DinoRunScore.objects.filter(pk=just_after_midnight.pk).update(
            recorded_at=start_of_day + timedelta(minutes=30)
        )
        DinoRunScore.objects.filter(pk=late_last_night.pk).update(
            recorded_at=start_of_day - timedelta(minutes=30)
        )

        res = self.client.get(SCORES)

        self.assertEqual(res.data["best_today"], {"player_name": "Asha", "score": 400})

    def test_only_a_players_best_run_is_on_the_board(self):
        """A second go that went badly should not push a good one off."""
        self.client.post(SCORES, a_run(), format="json")
        res = self.client.post(SCORES, a_run(distance=30, strawberries=0, golden=0), format="json")

        self.assertEqual(len(res.data["board"]), 1)
        self.assertEqual(res.data["board"][0]["score"], 1284)

    def test_one_persons_runs_sit_together_however_they_typed_their_name(self):
        self.client.post(SCORES, a_run(player_name="daudi"), format="json")
        res = self.client.post(SCORES, a_run(player_name="  DAUDI  ", distance=20, strawberries=0, golden=0), format="json")

        self.assertEqual(len(res.data["board"]), 1)
        self.assertEqual(res.data["board"][0]["player_name"], "daudi")

    def test_the_board_carries_the_berries_the_design_prints(self):
        res = self.client.post(SCORES, a_run(), format="json")

        self.assertEqual(res.data["board"][0]["strawberries"], 23)
        self.assertEqual(res.data["board"][0]["golden"], 1)

    def test_an_empty_board_says_so_rather_than_failing(self):
        res = self.client.get(SCORES)

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["board"], [])
        self.assertIsNone(res.data["best_today"])


class RefusingARunTests(APITestCase):
    """
    What the server can and cannot know.

    It cannot know whether anybody jumped. It can know whether a run's own six
    numbers can all be true at once, which catches a score typed in by hand, a
    stopwatch that ran while the tab was asleep, and a decimal point in the
    wrong place.
    """

    def test_a_run_with_no_name_is_refused_with_a_code(self):
        res = self.client.post(SCORES, a_run(player_name="   "), format="json")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "name_missing")

    def test_a_score_that_does_not_add_up_is_refused(self):
        res = self.client.post(SCORES, a_run(score=99_999), format="json")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "score_mismatch")
        self.assertIn("1284", res.data["score"][0])

    def test_a_distance_the_garden_could_not_have_scrolled_is_refused(self):
        """Flat out from the first step is already more than any real run."""
        res = self.client.post(SCORES, a_run(ran_for_ms=5_000), format="json")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "distance_impossible")

    def test_more_berries_than_the_garden_held_is_refused(self):
        res = self.client.post(
            SCORES, a_run(distance=60, strawberries=200, golden=0, ran_for_ms=9_000), format="json"
        )

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "too_many_berries")

    def test_a_run_that_never_started_is_refused(self):
        res = self.client.post(
            SCORES, a_run(distance=0, strawberries=0, golden=0, ran_for_ms=0), format="json"
        )

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "no_run")

    def test_a_run_has_to_say_what_ended_it(self):
        """The design's sheet says "Oops, a mushroom!", so it has to know."""
        run = a_run()
        del run["ended_by"]

        res = self.client.post(SCORES, run, format="json")

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)


class TakingARunOffTheBoardTests(APITestCase):
    def setUp(self):
        self.score = DinoRunScore.objects.create(
            player_name="Not A Name",
            score=points_for(100, 0, 0),
            distance=100,
            ran_for_ms=20_000,
            ended_by="basket",
        )

    def test_a_guest_may_not_delete_a_run(self):
        res = self.client.delete(reverse("dino-score-detail", args=[self.score.pk]))

        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_an_admin_may_and_gets_the_board_back(self):
        self.client.force_authenticate(
            User.objects.create_user(email="step8@invalid.test", password="x")
        )

        res = self.client.delete(reverse("dino-score-detail", args=[self.score.pk]))

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["board"], [])
        self.assertFalse(DinoRunScore.objects.exists())
