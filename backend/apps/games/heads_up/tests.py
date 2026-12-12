"""Berry Heads Up: the deck a round is dealt, and the rounds a phone sends back."""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import DECK_SIZE, HeadsUpScore, HeadsUpWord, score_for

User = get_user_model()

RULES = reverse("headsup-rules")
CATEGORIES = reverse("headsup-categories")
DECK = reverse("headsup-deck")
WORDS = reverse("headsup-words")
SCORES = reverse("headsup-scores")


def a_round(**changes) -> dict:
    """A round that adds up: the design's "5 correct − 2 passes" under a 3."""
    played = {
        "player_name": "Neema",
        "category": "animals",
        "difficulty": "easy",
        "seconds": 60,
        "correct": 5,
        "passed": 2,
    }
    played.update(changes)
    played.setdefault("score", score_for(played["correct"], played["passed"]))
    return played


class RulesTests(APITestCase):
    def test_the_phone_is_told_what_a_pass_costs(self):
        response = self.client.get(RULES)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["points_correct"], 1)
        self.assertEqual(response.data["points_pass"], -1)
        self.assertEqual(response.data["round_seconds"], [30, 60, 90])

    def test_the_chips_are_told_what_is_in_each_category(self):
        response = self.client.get(CATEGORIES)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 10)
        animals = next(row for row in response.data if row["code"] == "animals")
        self.assertEqual(animals["total"], 9)
        self.assertEqual(animals["counts"]["easy"], 3)


class DeckTests(APITestCase):
    def test_a_guest_can_be_dealt_a_deck_without_signing_in(self):
        response = self.client.get(DECK, {"category": "animals", "difficulty": "easy"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["category"], "animals")
        self.assertTrue(response.data["words"])

    def test_the_chosen_difficulty_is_dealt_first(self):
        words = self.client.get(DECK, {"category": "animals", "difficulty": "hard"}).data["words"]
        self.assertEqual([word["difficulty"] for word in words[:3]], ["hard"] * 3)

    def test_a_thin_band_widens_to_the_category_rather_than_running_out(self):
        # Three hard animals is a third of a minute's play. The round has to
        # keep going, and the rest of the category is what it keeps going on.
        self.assertEqual(HeadsUpWord.objects.filter(category="animals", difficulty="hard").count(), 3)
        words = self.client.get(DECK, {"category": "animals", "difficulty": "hard"}).data["words"]
        self.assertEqual(len(words), 9)
        self.assertEqual({word["category"] for word in words}, {"animals"})

    def test_a_deck_never_runs_past_its_size(self):
        HeadsUpWord.objects.bulk_create(
            [
                HeadsUpWord(text_en=f"Extra {n}", category="animals", difficulty="easy")
                for n in range(DECK_SIZE + 10)
            ]
        )
        words = self.client.get(DECK, {"category": "animals", "difficulty": "easy"}).data["words"]
        self.assertEqual(len(words), DECK_SIZE)

    def test_two_rounds_are_not_dealt_the_same_order(self):
        # Shuffled per round. Nine words have 362,880 orderings, so four
        # identical deals in a row would not be luck.
        deals = {
            tuple(
                word["id"]
                for word in self.client.get(
                    DECK, {"category": "animals", "difficulty": "easy"}
                ).data["words"]
            )
            for _ in range(4)
        }
        self.assertGreater(len(deals), 1)

    def test_an_unknown_category_is_refused(self):
        response = self.client.get(DECK, {"category": "dragons", "difficulty": "easy"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"], ["unknown_category"])

    def test_an_empty_category_says_so_rather_than_dealing_nothing(self):
        HeadsUpWord.objects.filter(category="music").delete()
        response = self.client.get(DECK, {"category": "music", "difficulty": "easy"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"], ["no_words"])

    def test_a_deck_is_not_cached(self):
        response = self.client.get(DECK, {"category": "animals", "difficulty": "easy"})
        self.assertEqual(response["Cache-Control"], "no-store")


class SavingARoundTests(APITestCase):
    def test_a_phone_with_no_sign_in_can_save_a_round(self):
        response = self.client.post(SCORES, a_round(), format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        saved = HeadsUpScore.objects.get()
        self.assertEqual(saved.score, 3)
        self.assertEqual(response.data["board"][0]["player_name"], "Neema")

    def test_a_pass_costs_a_point(self):
        self.assertEqual(score_for(5, 2), 3)
        self.assertEqual(score_for(0, 3), -3)

    def test_a_round_of_nothing_but_passes_still_saves(self):
        # It scores below zero, which is a real outcome of a hard category
        # and not an error. Refusing it would quietly delete a bad round.
        response = self.client.post(SCORES, a_round(correct=0, passed=3), format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(HeadsUpScore.objects.get().score, -3)

    def test_the_name_is_folded_so_one_player_is_one_player(self):
        self.client.post(SCORES, a_round(player_name="Mama  Amina"), format="json")
        self.client.post(SCORES, a_round(player_name="mama amina", correct=8), format="json")
        self.assertEqual(
            set(HeadsUpScore.objects.values_list("player_key", flat=True)), {"mama amina"}
        )

    def test_the_board_shows_each_players_best_round(self):
        self.client.post(SCORES, a_round(player_name="Neema", correct=8, passed=0), format="json")
        self.client.post(SCORES, a_round(player_name="Neema", correct=1, passed=4), format="json")
        board = self.client.get(SCORES).data["board"]
        self.assertEqual(len(board), 1)
        self.assertEqual(board[0]["score"], 8)

    def test_the_board_is_ranked_here_so_no_two_screens_disagree(self):
        self.client.post(SCORES, a_round(player_name="Daudi", correct=4, passed=0), format="json")
        self.client.post(SCORES, a_round(player_name="Grace", correct=9, passed=1), format="json")
        board = self.client.get(SCORES).data["board"]
        self.assertEqual([(row["rank"], row["player_name"]) for row in board], [(1, "Grace"), (2, "Daudi")])


class RefusingARoundTests(APITestCase):
    def refusal(self, **changes) -> str:
        response = self.client.post(SCORES, a_round(**changes), format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        return response.data["code"][0]

    def test_a_round_with_no_name_is_refused(self):
        self.assertEqual(self.refusal(player_name="  "), "name_missing")

    def test_a_score_that_does_not_add_up_is_refused(self):
        self.assertEqual(self.refusal(score=99), "score_mismatch")

    def test_a_round_length_nobody_was_offered_is_refused(self):
        self.assertEqual(self.refusal(seconds=600), "unknown_length")

    def test_more_answers_than_the_round_had_room_for_is_refused(self):
        # Thirty seconds cannot hold forty answers: the tilt has to leave the
        # firing band and come back between two of them.
        self.assertEqual(self.refusal(seconds=30, correct=40, passed=0), "too_many_answers")

    def test_an_unknown_category_is_refused(self):
        self.assertEqual(self.refusal(category="dragons"), "unknown_category")

    def test_nothing_is_saved_when_a_round_is_refused(self):
        self.refusal(score=99)
        self.assertEqual(HeadsUpScore.objects.count(), 0)


class TheWordBankTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(email="step10@invalid.test", password="x" * 14)

    def test_a_guest_cannot_write_a_word(self):
        response = self.client.post(
            WORDS, {"text_en": "Mine", "category": "animals", "difficulty": "easy"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_an_admin_can_add_one(self):
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            WORDS, {"text_en": "Hornbill", "category": "animals", "difficulty": "medium"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(HeadsUpWord.objects.filter(text_en="Hornbill").exists())

    def test_the_same_word_cannot_be_added_twice(self):
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            WORDS, {"text_en": "lion", "category": "animals", "difficulty": "easy"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_only_an_admin_may_take_a_round_off_the_board(self):
        self.client.post(SCORES, a_round(), format="json")
        row = HeadsUpScore.objects.get()
        url = reverse("headsup-score-detail", args=[row.pk])

        self.assertEqual(self.client.delete(url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(self.admin)
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["board"], [])
