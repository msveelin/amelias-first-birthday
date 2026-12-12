"""
The Berry Photo Hunt: what a guest may send, what the host may see, and the
arithmetic of the board.

Photographs are written to a temporary MEDIA_ROOT that is removed when the
module finishes, so running the suite does not leave files in `backend/media`.
"""
import shutil
import tempfile
from io import BytesIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from ..models import Team
from .models import HuntEntry, HuntMission

User = get_user_model()

MISSIONS = reverse("hunt-missions")
BOARD = reverse("hunt-board")
MINE = reverse("hunt-mine")
ENTRIES = reverse("hunt-entries")

MEDIA = tempfile.mkdtemp(prefix="olb-hunt-")


def tearDownModule():  # noqa: N802 - unittest's own spelling
    shutil.rmtree(MEDIA, ignore_errors=True)


def a_photo(width: int = 120, height: int = 80, exif: bool = False) -> BytesIO:
    """
    A real JPEG, because the pipeline decodes what it is given.

    With `exif`, it carries the things a phone actually attaches: which way up
    the picture is, the device that took it, and where it was taken.
    """
    image = Image.new("RGB", (width, height), (200, 67, 79))
    buffer = BytesIO()
    if exif:
        tags = Image.Exif()
        tags[0x0112] = 6  # Orientation: rotate 90° clockwise to view
        tags[0x010F] = "ACME"  # Make
        tags[0x0110] = "Phone X"  # Model
        gps = tags.get_ifd(0x8825)
        gps[1] = "S"  # latitude ref
        gps[2] = (3.0, 22.0, 0.0)  # 3°22'S — Arusha
        image.save(buffer, format="JPEG", exif=tags)
    else:
        image.save(buffer, format="JPEG")
    buffer.seek(0)
    buffer.name = "photo.jpg"
    return buffer


def a_detailed_photo(width: int = 320, height: int = 240) -> BytesIO:
    """
    A photograph with detail in it, for the tests that care about quality.

    `a_photo` is one flat colour, which is the right thing for the tests that
    only need *a* valid JPEG — and useless for asking whether a copy was
    re-encoded, because flat colour comes through any re-encode untouched.
    """
    image = Image.new("RGB", (width, height))
    pixels = image.load()
    for y in range(height):
        for x in range(width):
            pixels[x, y] = ((x * 7 + y * 3) % 256, (x * 3 + y * 11) % 256, (x * 13 + y * 5) % 256)
    buffer = BytesIO()
    image.save(buffer, format="JPEG", quality=92)
    buffer.seek(0)
    buffer.name = "detailed.jpg"
    return buffer


@override_settings(MEDIA_ROOT=MEDIA)
class HuntTestCase(APITestCase):
    """Three missions and a team, which every test here starts from."""

    def setUp(self):
        # The five design missions and the three mockup teams ship seeded in a
        # data migration, which the test database runs too. They are cleared
        # here rather than used: the board's arithmetic is checked against
        # exact prices, and a seeded list that somebody re-prices next year
        # would make these tests fail for a reason that is not a defect.
        HuntMission.objects.all().delete()
        Team.objects.all().delete()

        self.hug = HuntMission.objects.create(
            title_en="The Sweetest Hug",
            description_en="Hug someone you just met",
            points=10,
            position=1,
        )
        self.berries = HuntMission.objects.create(
            title_en="Strawberry Spotting",
            description_en="Find five strawberries in one shot",
            points=10,
            position=2,
        )
        self.pose = HuntMission.objects.create(
            title_en="Strike a Pose",
            description_en="Your best birthday pose",
            points=20,
            position=3,
        )
        self.daisies = Team.objects.create(name="Daisies", position=1)

    def as_admin(self):
        admin = User.objects.create_user(email="step9@invalid.test", password="x" * 14)
        self.client.force_authenticate(admin)
        return admin

    def submit(self, mission=None, name="Grace", team=None, photo=None):
        payload = {
            "mission": (mission or self.hug).pk,
            "hunter_name": name,
            "photo": photo or a_photo(),
        }
        if team is not None:
            payload["team"] = team.pk
        return self.client.post(ENTRIES, payload, format="multipart")


class MissionListTests(HuntTestCase):
    def test_a_guest_can_read_the_missions_without_signing_in(self):
        response = self.client.get(MISSIONS)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            [row["title_en"] for row in response.data],
            ["The Sweetest Hug", "Strawberry Spotting", "Strike a Pose"],
        )

    def test_a_switched_off_mission_is_not_offered_to_a_guest(self):
        self.pose.active = False
        self.pose.save()
        titles = [row["title_en"] for row in self.client.get(MISSIONS).data]
        self.assertNotIn("Strike a Pose", titles)

    def test_an_admin_still_sees_a_switched_off_mission(self):
        self.pose.active = False
        self.pose.save()
        self.as_admin()
        titles = [row["title_en"] for row in self.client.get(MISSIONS).data]
        self.assertIn("Strike a Pose", titles)

    def test_a_guest_cannot_write_a_mission(self):
        response = self.client.post(
            MISSIONS, {"title_en": "Mine now", "description_en": "x"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_two_missions_cannot_share_a_title(self):
        self.as_admin()
        response = self.client.post(
            MISSIONS,
            {"title_en": "the sweetest hug", "description_en": "x"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class SendingAPhotoTests(HuntTestCase):
    def test_a_guest_with_no_sign_in_can_send_one(self):
        response = self.submit()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        entry = HuntEntry.objects.get()
        self.assertEqual(entry.hunter_name, "Grace")
        self.assertEqual(entry.status, HuntEntry.Status.WAITING)
        self.assertEqual(entry.points, 0)

    def test_it_waits_for_the_host_rather_than_appearing_on_the_board(self):
        self.submit()
        board = self.client.get(BOARD).data
        self.assertEqual(board["photos"], [])
        self.assertEqual(board["leaderboard"], [])
        self.assertEqual(board["counts"]["waiting"], 1)

    def test_the_name_is_folded_so_one_hunter_is_one_hunter(self):
        self.submit(name="Mama  Amina")
        self.submit(mission=self.berries, name="mama amina")
        # `set` rather than `.distinct()`: the model orders by submitted_at,
        # which Django adds to the SELECT, and a DISTINCT over two different
        # timestamps dedupes nothing.
        self.assertEqual(set(HuntEntry.objects.values_list("hunter_key", flat=True)), {"mama amina"})

    def test_a_photo_without_a_name_is_refused(self):
        response = self.submit(name="   ")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "name_missing")

    def test_something_that_is_not_an_image_is_refused(self):
        not_a_photo = BytesIO(b"this is not a JPEG, whatever it is called")
        not_a_photo.name = "photo.jpg"
        response = self.submit(photo=not_a_photo)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(HuntEntry.objects.count(), 0)

    @override_settings(MEDIA_ROOT=MEDIA, MAX_UPLOAD_BYTES=200)
    def test_a_photo_over_the_size_cap_is_refused(self):
        response = self.submit(photo=a_photo(600, 600))
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "too_big")

    def test_a_photo_with_too_many_pixels_is_refused_before_it_is_resized(self):
        # The real cap is fifty million pixels, which is not worth allocating
        # in a test; what matters is that the check happens at all.
        with mock.patch("apps.gallery.images.MAX_PIXELS", 100):
            response = self.submit(photo=a_photo(120, 80))
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "image_too_large")

    def test_a_mission_that_is_switched_off_cannot_be_photographed(self):
        self.pose.active = False
        self.pose.save()
        response = self.submit(mission=self.pose)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


@override_settings(MEDIA_ROOT=MEDIA)
class WhatWeKeepTests(HuntTestCase):
    """What the stored file is, which is not what was uploaded."""

    def test_the_metadata_a_phone_attached_does_not_survive(self):
        self.submit(photo=a_photo(120, 80, exif=True))
        entry = HuntEntry.objects.get()
        # All three renditions, and the original most of all: it is the one
        # a guest downloads and keeps.
        for field in (entry.original, entry.photo, entry.thumbnail):
            with Image.open(field.path) as stored:
                # No EXIF at all, rather than a list of tags we remembered to
                # remove: that is the difference between stripping metadata
                # and keeping up with where metadata hides. The motivating
                # case is GPS — a photo taken at the family's house.
                self.assertEqual(dict(stored.getexif()), {})

    def test_a_sideways_photo_is_stored_the_right_way_up(self):
        # Orientation 6 means "rotate clockwise to view", so a 120x80 upload
        # is really an 80x120 picture. Strip the EXIF without acting on it and
        # every portrait photo at the party comes out on its side.
        self.submit(photo=a_photo(120, 80, exif=True))
        entry = HuntEntry.objects.get()
        self.assertEqual((entry.width, entry.height), (80, 120))
        for field in (entry.original, entry.photo):
            with Image.open(field.path) as stored:
                self.assertEqual(stored.size, (80, 120))

    def test_three_renditions_are_stored(self):
        self.submit(photo=a_photo(2400, 1800))
        entry = HuntEntry.objects.get()

        with Image.open(entry.thumbnail.path) as thumb:
            self.assertLessEqual(max(thumb.size), 480)
        with Image.open(entry.photo.path) as display:
            self.assertLessEqual(max(display.size), 1600)
        # The keepsake keeps every pixel it arrived with.
        with Image.open(entry.original.path) as original:
            self.assertEqual(original.size, (2400, 1800))

    def test_an_unrotated_jpeg_keeps_its_exact_pixels(self):
        """
        The point of the original: no generation loss at all.

        A JPEG that needs no rotation has its metadata segments removed and
        its compressed scan data copied over byte for byte, so what comes
        back out is what went in.

        **The photograph here is detailed on purpose.** The flat rectangle the
        other tests use survives any re-encode exactly, so it cannot tell a
        lossless copy from a lossy one — a version of this test written with
        one passed while the code was still re-encoding through Pillow and
        losing a fifth of the file.
        """
        source = a_detailed_photo()
        before = Image.open(source).convert("RGB").tobytes()
        source.seek(0)
        self.submit(photo=source)

        entry = HuntEntry.objects.get()
        with Image.open(entry.original.path) as original:
            self.assertEqual(original.convert("RGB").tobytes(), before)

    def test_a_detailed_photo_would_catch_a_re_encode(self):
        """A guard on the test above: this image does not survive a re-encode."""
        source = a_detailed_photo()
        before = Image.open(source).convert("RGB").tobytes()

        squeezed = BytesIO()
        source.seek(0)
        Image.open(source).save(squeezed, format="JPEG", quality=95)
        squeezed.seek(0)
        self.assertNotEqual(Image.open(squeezed).convert("RGB").tobytes(), before)

    def test_the_original_is_not_the_display_copy(self):
        # Two files, not one row pointing at the same thing twice.
        self.submit(photo=a_photo(2400, 1800))
        entry = HuntEntry.objects.get()
        self.assertNotEqual(entry.original.name, entry.photo.name)
        self.assertGreater(entry.original.size, entry.photo.size)

    def test_the_filename_is_not_guessable_from_the_mission_and_the_name(self):
        import re

        self.submit(name="Grace", mission=self.hug)
        entry = HuntEntry.objects.get()

        for field in (entry.original, entry.photo, entry.thumbnail):
            stored = field.name.lower()
            # Nothing anybody could know about the photo is in its name.
            for guessable in ("grace", "hug", "sweetest"):
                self.assertNotIn(guessable, stored)
            # And the part that is left is a full uuid4, which is the actual
            # reason it cannot be guessed. Asserting the row's id is absent
            # would be a weaker test *and* a flaky one: a two-digit id turns
            # up inside a thirty-two character hex string often enough to
            # fail on its own.
            self.assertRegex(stored, r"^hunt/[0-9a-f]{32}(-full|-thumb)?\.(jpg|png)$")

    def test_deleting_an_entry_takes_its_files_with_it(self):
        self.submit()
        entry = HuntEntry.objects.get()
        kept = [entry.original.path, entry.photo.path, entry.thumbnail.path]
        self.as_admin()
        response = self.client.delete(reverse("hunt-entry-detail", args=[entry.pk]))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        import os

        # All three go, or media/ only ever grows.
        for path in kept:
            self.assertFalse(os.path.exists(path))


@override_settings(MEDIA_ROOT=MEDIA)
class ReviewingTests(HuntTestCase):
    def review(self, entry, decision):
        return self.client.post(
            reverse("hunt-entry-review", args=[entry.pk]), {"decision": decision}, format="json"
        )

    def test_the_queue_is_not_readable_without_signing_in(self):
        self.submit()
        self.assertEqual(self.client.get(ENTRIES).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_the_host_sees_the_waiting_photos(self):
        self.submit()
        self.as_admin()
        response = self.client.get(ENTRIES, {"status": "waiting"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertTrue(response.data[0]["photo_url"])

    def test_a_guest_cannot_approve_their_own_photo(self):
        self.submit()
        entry = HuntEntry.objects.get()
        self.assertEqual(self.review(entry, "approve").status_code, status.HTTP_401_UNAUTHORIZED)

    def test_approving_awards_the_missions_points(self):
        self.submit(mission=self.pose)
        entry = HuntEntry.objects.get()
        self.as_admin()
        response = self.review(entry, "approve")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        entry.refresh_from_db()
        self.assertEqual(entry.status, HuntEntry.Status.APPROVED)
        self.assertEqual(entry.points, 20)
        self.assertEqual(response.data["leaderboard"][0], {"rank": 1, "name": "Grace", "points": 20, "approved": 1})

    def test_rejecting_an_approved_photo_takes_the_points_back(self):
        self.submit()
        entry = HuntEntry.objects.get()
        self.as_admin()
        self.review(entry, "approve")
        response = self.review(entry, "reject")
        entry.refresh_from_db()
        self.assertEqual(entry.status, HuntEntry.Status.REJECTED)
        self.assertEqual(entry.points, 0)
        self.assertEqual(response.data["leaderboard"], [])

    def test_a_re_priced_mission_does_not_rewrite_what_was_awarded(self):
        self.submit()
        entry = HuntEntry.objects.get()
        self.as_admin()
        self.review(entry, "approve")
        self.hug.points = 500
        self.hug.save()
        entry.refresh_from_db()
        self.assertEqual(entry.points, 10)

    def test_an_unknown_decision_is_refused(self):
        self.submit()
        entry = HuntEntry.objects.get()
        self.as_admin()
        response = self.review(entry, "maybe")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_an_approved_photo_reaches_the_board(self):
        self.submit()
        entry = HuntEntry.objects.get()
        self.as_admin()
        self.review(entry, "approve")
        self.client.force_authenticate(None)
        board = self.client.get(BOARD).data
        self.assertEqual(len(board["photos"]), 1)
        self.assertEqual(board["photos"][0]["credited_to"], "Grace")
        self.assertEqual(board["photos"][0]["mission_title_en"], "The Sweetest Hug")


@override_settings(MEDIA_ROOT=MEDIA)
class LeaderboardTests(HuntTestCase):
    def approve(self, entry):
        entry.status = HuntEntry.Status.APPROVED
        entry.points = entry.mission.points
        entry.save()

    def test_one_mission_pays_once_however_many_photos_are_approved(self):
        self.submit(name="Grace", mission=self.hug)
        self.submit(name="Grace", mission=self.hug)
        for entry in HuntEntry.objects.all():
            self.approve(entry)
        board = HuntEntry.leaderboard()
        self.assertEqual(board, [{"rank": 1, "name": "Grace", "points": 10, "approved": 2}])

    def test_a_photo_taken_for_a_team_scores_for_the_team(self):
        self.submit(name="Grace", team=self.daisies)
        self.approve(HuntEntry.objects.get())
        self.assertEqual(HuntEntry.leaderboard()[0]["name"], "Daisies")

    def test_two_team_mates_photographing_two_missions_both_count(self):
        self.submit(name="Grace", mission=self.hug, team=self.daisies)
        self.submit(name="Daudi", mission=self.pose, team=self.daisies)
        for entry in HuntEntry.objects.all():
            self.approve(entry)
        self.assertEqual(
            HuntEntry.leaderboard(),
            [{"rank": 1, "name": "Daisies", "points": 30, "approved": 2}],
        )

    def test_teams_and_lone_hunters_share_one_board(self):
        self.submit(name="Grace", mission=self.pose, team=self.daisies)  # 20
        self.submit(name="Daudi", mission=self.hug)  # 10
        for entry in HuntEntry.objects.all():
            self.approve(entry)
        self.assertEqual(
            [(row["rank"], row["name"]) for row in HuntEntry.leaderboard()],
            [(1, "Daisies"), (2, "Daudi")],
        )

    def test_a_tie_is_broken_by_photos_then_by_name(self):
        self.submit(name="Zuri", mission=self.hug)
        self.submit(name="Amina", mission=self.hug)
        for entry in HuntEntry.objects.all():
            self.approve(entry)
        self.assertEqual([row["name"] for row in HuntEntry.leaderboard()], ["Amina", "Zuri"])


@override_settings(MEDIA_ROOT=MEDIA)
class MyMissionsTests(HuntTestCase):
    def test_every_mission_starts_as_one_to_take(self):
        response = self.client.get(MINE, {"name": "Grace"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([row["status"] for row in response.data["missions"]], ["todo"] * 3)
        self.assertEqual(
            (response.data["approved"], response.data["waiting"], response.data["to_go"]),
            (0, 0, 3),
        )

    def test_the_header_counts_the_designs_three_numbers(self):
        self.submit(name="Grace", mission=self.hug)
        entry = HuntEntry.objects.get()
        entry.status = HuntEntry.Status.APPROVED
        entry.points = 10
        entry.save()
        self.submit(name="Grace", mission=self.berries)

        response = self.client.get(MINE, {"name": "Grace"}).data
        self.assertEqual(
            (response["approved"], response["waiting"], response["to_go"], response["points"]),
            (1, 1, 1, 10),
        )

    def test_somebody_elses_photo_is_not_on_my_list(self):
        self.submit(name="Daudi", mission=self.hug)
        response = self.client.get(MINE, {"name": "Grace"}).data
        self.assertEqual([row["status"] for row in response["missions"]], ["todo"] * 3)

    def test_a_team_mates_photo_is_on_my_list(self):
        self.submit(name="Daudi", mission=self.hug, team=self.daisies)
        response = self.client.get(MINE, {"name": "Grace", "team": self.daisies.pk}).data
        self.assertEqual(response["missions"][0]["status"], HuntEntry.Status.WAITING)

    def test_trying_again_replaces_a_rejection_rather_than_keeping_it(self):
        self.submit(name="Grace", mission=self.hug)
        first = HuntEntry.objects.get()
        first.status = HuntEntry.Status.REJECTED
        first.save()
        self.assertEqual(
            self.client.get(MINE, {"name": "Grace"}).data["missions"][0]["status"], "rejected"
        )

        self.submit(name="Grace", mission=self.hug)
        self.assertEqual(
            self.client.get(MINE, {"name": "Grace"}).data["missions"][0]["status"], "waiting"
        )
        # The rejected one is still on record for the host.
        self.assertEqual(HuntEntry.objects.count(), 2)

    def test_an_unknown_team_is_refused_rather_than_quietly_ignored(self):
        response = self.client.get(MINE, {"name": "Grace", "team": "9999"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "unknown_team")
