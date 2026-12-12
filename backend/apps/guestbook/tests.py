"""
The three things guests write, and the queue that holds them back.

The rule being tested over and over here is one rule: nothing a guest writes
is visible to anybody until an admin has approved it.
"""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.moderation import Status

from .models import GuestbookEntry, Prediction, PredictionQuestion, Wish

User = get_user_model()

GUESTBOOK = reverse("guestbook")
WISHES = reverse("wishes")
PREDICTIONS = reverse("predictions")
QUESTIONS = reverse("prediction-questions")
APPROVALS = reverse("approvals")


class GuestbookTests(APITestCase):
    def test_a_guest_can_sign_it_without_signing_in(self):
        response = self.client.post(
            GUESTBOOK, {"author_name": "Auntie Neema", "message": "Happy birthday!"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(GuestbookEntry.objects.get().status, Status.WAITING)

    def test_a_new_note_is_not_shown_to_anybody(self):
        self.client.post(
            GUESTBOOK, {"author_name": "Neema", "message": "Happy birthday!"}, format="json"
        )
        self.assertEqual(self.client.get(GUESTBOOK).data, [])

    def test_an_approved_note_is_shown(self):
        self.client.post(GUESTBOOK, {"author_name": "Neema", "message": "Hello"}, format="json")
        entry = GuestbookEntry.objects.get()
        entry.review("approve")
        listed = self.client.get(GUESTBOOK).data
        self.assertEqual(len(listed), 1)
        self.assertEqual(listed[0]["message"], "Hello")

    def test_a_rejected_note_is_not_shown_and_is_not_deleted(self):
        self.client.post(GUESTBOOK, {"author_name": "Neema", "message": "Hello"}, format="json")
        GuestbookEntry.objects.get().review("reject")
        self.assertEqual(self.client.get(GUESTBOOK).data, [])
        # Kept, so a rejection made by mistake can be put back.
        self.assertEqual(GuestbookEntry.objects.count(), 1)

    def test_a_note_with_no_name_is_refused(self):
        response = self.client.post(GUESTBOOK, {"author_name": "  ", "message": "x"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "name_missing")

    def test_a_note_with_no_message_is_refused(self):
        response = self.client.post(
            GUESTBOOK, {"author_name": "Neema", "message": "   "}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "message_missing")

    def test_a_guest_cannot_take_somebody_elses_note_down(self):
        self.client.post(GUESTBOOK, {"author_name": "Neema", "message": "Hello"}, format="json")
        entry = GuestbookEntry.objects.get()
        response = self.client.delete(reverse("guestbook-detail", args=[entry.pk]))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class WishTests(APITestCase):
    def test_a_wish_waits_like_everything_else(self):
        self.client.post(WISHES, {"author_name": "Daudi", "message": "Heri!"}, format="json")
        self.assertEqual(Wish.objects.get().status, Status.WAITING)
        self.assertEqual(self.client.get(WISHES).data, [])

    def test_the_wall_shows_approved_wishes_newest_first(self):
        for name in ("Grace", "Daudi", "Amina"):
            self.client.post(WISHES, {"author_name": name, "message": "x"}, format="json")
        for wish in Wish.objects.all():
            wish.review("approve")
        self.assertEqual(
            [row["author_name"] for row in self.client.get(WISHES).data],
            ["Amina", "Daudi", "Grace"],
        )

    def test_a_wish_of_only_spaces_is_refused(self):
        response = self.client.post(
            WISHES, {"author_name": "Daudi", "message": "   "}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "message_missing")


class PredictionTests(APITestCase):
    def setUp(self):
        self.questions = list(PredictionQuestion.objects.all())
        self.assertEqual(len(self.questions), 4)  # the seeded four

    def seal(self, name="Joseph", **answers):
        return self.client.post(
            PREDICTIONS, {"author_name": name, "answers": answers}, format="json"
        )

    def test_the_questions_are_public(self):
        response = self.client.get(QUESTIONS)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 4)

    def test_sealing_saves_one_row_per_answer(self):
        response = self.seal(
            **{str(self.questions[0].pk): "Baba", str(self.questions[1].pk): "A pilot"}
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["sealed"], 2)
        self.assertEqual(Prediction.objects.count(), 2)

    def test_a_blank_answer_is_dropped_rather_than_refused(self):
        # Two of the design's four questions are drawn empty. Somebody who
        # answers two of four has still taken part.
        response = self.seal(
            **{str(self.questions[0].pk): "Baba", str(self.questions[1].pk): "  "}
        )
        self.assertEqual(response.data["sealed"], 1)

    def test_answering_nothing_at_all_is_refused(self):
        response = self.seal(**{str(self.questions[0].pk): ""})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "nothing_answered")

    def test_an_unknown_question_is_refused(self):
        response = self.seal(**{"9999": "Baba"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "unknown_question")

    def test_changing_your_mind_replaces_your_answer(self):
        self.seal(**{str(self.questions[0].pk): "Baba"})
        self.seal(**{str(self.questions[0].pk): "Mama"})
        self.assertEqual(Prediction.objects.count(), 1)
        self.assertEqual(Prediction.objects.get().answer, "Mama")

    def test_changing_an_approved_answer_sends_it_back_for_approval(self):
        # Otherwise editing an approved prediction is a way onto the wall
        # without an admin ever seeing what was written.
        self.seal(**{str(self.questions[0].pk): "Baba"})
        Prediction.objects.get().review("approve")
        self.seal(**{str(self.questions[0].pk): "Something else entirely"})
        self.assertEqual(Prediction.objects.get().status, Status.WAITING)

    def test_two_guests_answering_one_question_are_two_rows(self):
        self.seal(name="Joseph", **{str(self.questions[0].pk): "Baba"})
        self.seal(name="Grace", **{str(self.questions[0].pk): "Mama"})
        self.assertEqual(Prediction.objects.count(), 2)

    def test_only_approved_answers_are_public(self):
        self.seal(**{str(self.questions[0].pk): "Baba"})
        self.assertEqual(self.client.get(PREDICTIONS).data, [])
        Prediction.objects.get().review("approve")
        self.assertEqual(len(self.client.get(PREDICTIONS).data), 1)


class ApprovalQueueTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(email="step11@invalid.test", password="x" * 14)
        self.question = PredictionQuestion.objects.first()
        self.client.post(GUESTBOOK, {"author_name": "Neema", "message": "Hello"}, format="json")
        self.client.post(WISHES, {"author_name": "Daudi", "message": "Heri!"}, format="json")
        self.client.post(
            PREDICTIONS,
            {"author_name": "Joseph", "answers": {str(self.question.pk): "Baba"}},
            format="json",
        )

    def test_the_queue_is_not_public(self):
        self.assertEqual(self.client.get(APPROVALS).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_it_holds_every_kind_at_once(self):
        self.client.force_authenticate(self.admin)
        response = self.client.get(APPROVALS)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual({row["kind"] for row in response.data["items"]}, {"guestbook", "wish", "prediction"})
        self.assertEqual(response.data["counts"]["all"], 3)

    def test_it_can_be_narrowed_to_one_kind(self):
        self.client.force_authenticate(self.admin)
        response = self.client.get(APPROVALS, {"kind": "wish"})
        self.assertEqual([row["kind"] for row in response.data["items"]], ["wish"])

    def test_approving_from_the_queue_puts_it_on_the_page(self):
        self.client.force_authenticate(self.admin)
        wish = Wish.objects.get()
        response = self.client.post(
            reverse("approval-decision", args=["wish", wish.pk]),
            {"decision": "approve"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["counts"]["all"], 2)

        self.client.force_authenticate(None)
        self.assertEqual(len(self.client.get(WISHES).data), 1)

    def test_an_approval_records_who_made_it(self):
        self.client.force_authenticate(self.admin)
        wish = Wish.objects.get()
        self.client.post(
            reverse("approval-decision", args=["wish", wish.pk]),
            {"decision": "approve"},
            format="json",
        )
        wish.refresh_from_db()
        self.assertEqual(wish.reviewed_by, self.admin)
        self.assertIsNotNone(wish.reviewed_at)

    def test_a_guest_cannot_approve_their_own_wish(self):
        wish = Wish.objects.get()
        response = self.client.post(
            reverse("approval-decision", args=["wish", wish.pk]),
            {"decision": "approve"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_an_unknown_kind_is_refused(self):
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            reverse("approval-decision", args=["sandwich", 1]), {"decision": "approve"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "unknown_kind")

    def test_rejecting_keeps_the_row_out_of_the_queue_and_in_the_table(self):
        self.client.force_authenticate(self.admin)
        wish = Wish.objects.get()
        self.client.post(
            reverse("approval-decision", args=["wish", wish.pk]),
            {"decision": "reject"},
            format="json",
        )
        waiting = self.client.get(APPROVALS).data
        self.assertNotIn("wish", {row["kind"] for row in waiting["items"]})
        rejected = self.client.get(APPROVALS, {"status": "rejected"}).data
        self.assertEqual([row["kind"] for row in rejected["items"]], ["wish"])
