"""
The gallery: the name gate, what it is worth, and what it holds back.

The gate is the interesting part. These tests pin what it actually does —
refuse a name that is not on the guest list, on every endpoint and not only
on the way in — and, just as deliberately, they do not pretend it is more
than that: `test_the_gate_opens_for_anybody_who_knows_a_guests_name` is a
test of a real property of this design, not an oversight.
"""
import shutil
import tempfile
from io import BytesIO

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from apps.guests.models import Guest
from apps.moderation import Status

from .models import Album, GalleryPhoto

User = get_user_model()

OPEN = reverse("gallery-open")
PHOTOS = reverse("gallery-photos")

MEDIA = tempfile.mkdtemp(prefix="olb-gallery-")


def tearDownModule():  # noqa: N802 - unittest's own spelling
    shutil.rmtree(MEDIA, ignore_errors=True)


def a_photo(width: int = 200, height: int = 140) -> BytesIO:
    image = Image.new("RGB", (width, height), (200, 67, 79))
    buffer = BytesIO()
    image.save(buffer, format="JPEG")
    buffer.seek(0)
    buffer.name = "photo.jpg"
    return buffer


@override_settings(MEDIA_ROOT=MEDIA)
class GalleryTestCase(APITestCase):
    def setUp(self):
        self.guest = Guest.objects.create(name="Neema Mushi", group=Guest.Group.FAMILY)
        Guest.objects.create(name="Grace Lyimo", group=Guest.Group.FRIENDS)

    def as_admin(self):
        admin = User.objects.create_user(email="gallery@invalid.test", password="x" * 14)
        self.client.force_authenticate(admin)
        return admin

    def upload(self, name="Neema Mushi", album=Album.PARTY_DAY, photo=None):
        return self.client.post(
            PHOTOS,
            {"author_name": name, "album": album, "photo": photo or a_photo()},
            format="multipart",
        )


class TheNameGateTests(GalleryTestCase):
    def test_a_name_on_the_list_opens_it(self):
        response = self.client.post(OPEN, {"name": "neema  mushi"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Answered with the spelling the family wrote, so screen W5 greets
        # them the way their name appears on the guest list.
        self.assertEqual(response.data["name"], "Neema Mushi")

    def test_a_name_that_is_not_on_the_list_is_refused(self):
        response = self.client.post(OPEN, {"name": "Somebody Else"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "name_not_found")

    def test_opening_it_is_recorded_against_the_guest(self):
        self.client.post(OPEN, {"name": "Neema Mushi"}, format="json")
        self.guest.refresh_from_db()
        self.assertIsNotNone(self.guest.gallery_opened_at)

    def test_the_first_time_is_the_one_that_is_recorded(self):
        self.client.post(OPEN, {"name": "Neema Mushi"}, format="json")
        self.guest.refresh_from_db()
        first = self.guest.gallery_opened_at
        self.client.post(OPEN, {"name": "Neema Mushi"}, format="json")
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.gallery_opened_at, first)

    def test_the_photos_cannot_be_read_without_a_name(self):
        # The gate is not a screen somebody passes through; it is on the
        # endpoint, which is reachable without the screen.
        self.assertEqual(self.client.get(PHOTOS).status_code, status.HTTP_400_BAD_REQUEST)

    def test_the_photos_cannot_be_read_with_a_name_that_is_not_on_the_list(self):
        response = self.client.get(PHOTOS, {"name": "Somebody Else"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_the_gate_opens_for_anybody_who_knows_a_guests_name(self):
        """
        This is a property of the design, not a defect.

        There is no password. Anyone who knows that Neema Mushi was invited
        can type it and see the gallery. The family asked for a gate a
        grandmother can walk through, and that is what this is — the note at
        the top of `models.py` says so plainly so that nobody later mistakes
        it for security.
        """
        response = self.client.get(PHOTOS, {"name": "Neema Mushi"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)


class UploadingTests(GalleryTestCase):
    def test_a_guest_on_the_list_can_add_a_photo(self):
        response = self.upload()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(GalleryPhoto.objects.get().status, Status.WAITING)

    def test_somebody_not_on_the_list_cannot(self):
        response = self.upload(name="Somebody Else")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["code"][0], "name_not_found")
        self.assertEqual(GalleryPhoto.objects.count(), 0)

    def test_a_new_photo_is_not_in_the_grid(self):
        self.upload()
        listed = self.client.get(PHOTOS, {"name": "Neema Mushi"}).data
        self.assertEqual(listed["photos"], [])
        # The design's "2 of your photos are waiting for approval".
        self.assertEqual(listed["waiting"], 1)

    def test_an_approved_photo_is_in_the_grid_for_everybody(self):
        self.upload(name="Neema Mushi")
        GalleryPhoto.objects.get().review("approve")
        listed = self.client.get(PHOTOS, {"name": "Grace Lyimo"}).data
        self.assertEqual(len(listed["photos"]), 1)
        self.assertEqual(listed["waiting"], 0)  # none of *Grace's* are waiting

    def test_the_upload_is_counted_against_the_guest(self):
        self.upload()
        self.upload()
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.upload_count, 2)

    def test_the_stored_photo_has_been_through_the_pipeline(self):
        self.upload()
        photo = GalleryPhoto.objects.get()
        self.assertTrue(photo.thumbnail)
        self.assertTrue(photo.original)
        self.assertEqual((photo.width, photo.height), (200, 140))

    def test_a_guest_downloads_the_full_quality_copy_not_the_grid_one(self):
        """
        The whole reason there are three files.

        The grid and the TV want something small; a guest saving their own
        photograph wants their photograph. The API hands out both, and the
        download link is the one pointed at `original_url`.
        """
        self.upload(photo=a_photo(2000, 1500))
        GalleryPhoto.objects.get().review("approve")

        row = self.client.get(PHOTOS, {"name": "Neema Mushi"}).data["photos"][0]
        self.assertNotEqual(row["original_url"], row["photo_url"])

        photo = GalleryPhoto.objects.get()
        with Image.open(photo.original.path) as original:
            self.assertEqual(original.size, (2000, 1500))
        with Image.open(photo.photo.path) as display:
            self.assertLessEqual(max(display.size), 1600)

    def test_a_file_that_is_not_an_image_is_refused(self):
        rubbish = BytesIO(b"not a JPEG at all")
        rubbish.name = "photo.jpg"
        response = self.client.post(
            PHOTOS, {"author_name": "Neema Mushi", "photo": rubbish}, format="multipart"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_the_album_chips_narrow_the_grid(self):
        self.upload(album=Album.FIRST_YEAR)
        self.upload(album=Album.PARTY_DAY)
        for photo in GalleryPhoto.objects.all():
            photo.review("approve")

        first_year = self.client.get(
            PHOTOS, {"name": "Neema Mushi", "album": Album.FIRST_YEAR}
        ).data
        self.assertEqual(len(first_year["photos"]), 1)
        self.assertEqual(first_year["photos"][0]["album"], Album.FIRST_YEAR)

    def test_only_an_admin_can_delete_a_photo(self):
        self.upload()
        photo = GalleryPhoto.objects.get()
        url = reverse("gallery-photo-detail", args=[photo.pk])
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.as_admin()
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(GalleryPhoto.objects.count(), 0)


@override_settings(MEDIA_ROOT=MEDIA)
class ThePhotoHuntAlbumTests(GalleryTestCase):
    """The hunt's approved photos show in the gallery, read where they live."""

    def setUp(self):
        super().setUp()
        from apps.games.photo_hunt.models import HuntEntry, HuntMission

        # The design's five missions ship seeded, so use the one that is
        # already there rather than making a second with the same title.
        self.mission = HuntMission.objects.get(title_en="The Sweetest Hug")
        self.entry = HuntEntry(mission=self.mission, hunter_name="Grace Lyimo")
        from django.core.files.base import ContentFile

        self.entry.photo.save("hunt.jpg", ContentFile(a_photo().read()), save=False)
        self.entry.save()

    def test_a_waiting_hunt_photo_is_not_in_the_gallery(self):
        listed = self.client.get(PHOTOS, {"name": "Neema Mushi"}).data
        self.assertEqual(listed["photos"], [])

    def test_an_approved_hunt_photo_appears_under_its_own_album(self):
        from apps.games.photo_hunt.models import HuntEntry

        self.entry.status = HuntEntry.Status.APPROVED
        self.entry.save()

        listed = self.client.get(
            PHOTOS, {"name": "Neema Mushi", "album": Album.PHOTO_HUNT}
        ).data
        self.assertEqual(len(listed["photos"]), 1)
        self.assertEqual(listed["photos"][0]["caption"], "The Sweetest Hug")
        self.assertEqual(listed["photos"][0]["author_name"], "Grace Lyimo")

    def test_a_hunt_photo_cannot_be_mistaken_for_a_gallery_one(self):
        # Its id is negative, so nothing can delete a gallery row by sending
        # a hunt row's id back.
        from apps.games.photo_hunt.models import HuntEntry

        self.entry.status = HuntEntry.Status.APPROVED
        self.entry.save()
        listed = self.client.get(PHOTOS, {"name": "Neema Mushi"}).data
        self.assertLess(listed["photos"][0]["id"], 0)


@override_settings(MEDIA_ROOT=MEDIA)
class TheDashboardsGalleryTests(GalleryTestCase):
    """
    The same endpoint, answering an admin instead of a guest.

    The dashboard needs what the guest screen must never show: photographs
    that nobody has approved yet.
    """

    def test_an_admin_needs_no_name(self):
        # A guest without one is refused; this is the whole difference.
        self.as_admin()
        response = self.client.get(PHOTOS)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_an_admin_sees_what_is_still_waiting(self):
        self.upload()
        self.as_admin()
        page = self.client.get(PHOTOS).data
        self.assertEqual(len(page["photos"]), 1)
        self.assertEqual(page["photos"][0]["status"], Status.WAITING)
        self.assertEqual(page["counts"]["waiting"], 1)

    def test_a_guest_still_sees_only_approved(self):
        self.upload()
        page = self.client.get(PHOTOS, {"name": "Neema Mushi"}).data
        self.assertEqual(page["photos"], [])

    def test_the_admins_view_narrows_by_status(self):
        self.upload()
        self.upload()
        GalleryPhoto.objects.first().review("approve")
        self.as_admin()
        waiting = self.client.get(PHOTOS, {"status": "waiting"}).data
        self.assertEqual(len(waiting["photos"]), 1)

    def test_an_admin_can_add_a_photo_without_being_on_the_guest_list(self):
        # The family putting their own photographs in are not guests, and
        # making them add themselves to the guest list to do it would be a
        # strange thing to ask.
        self.as_admin()
        response = self.client.post(
            PHOTOS,
            {"author_name": "Amelia's family", "album": Album.FIRST_YEAR, "photo": a_photo()},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        photo = GalleryPhoto.objects.get()
        self.assertEqual(photo.author_name, "Amelia's family")
        self.assertIsNone(photo.guest)

    def test_an_admins_upload_does_not_wait_for_an_admin(self):
        # They are the person who would approve it.
        self.as_admin()
        self.client.post(
            PHOTOS, {"author_name": "Amelia's family", "photo": a_photo()}, format="multipart"
        )
        self.assertEqual(GalleryPhoto.objects.get().status, Status.APPROVED)

    def test_a_guests_upload_still_waits_and_still_needs_the_guest_list(self):
        self.assertEqual(self.upload().status_code, status.HTTP_201_CREATED)
        self.assertEqual(GalleryPhoto.objects.get().status, Status.WAITING)

        refused = self.upload(name="Not A Guest")
        self.assertEqual(refused.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(refused.data["code"][0], "name_not_found")

    def test_an_admins_upload_is_not_counted_against_a_guest(self):
        self.as_admin()
        self.client.post(
            PHOTOS, {"author_name": "Amelia's family", "photo": a_photo()}, format="multipart"
        )
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.upload_count, 0)
