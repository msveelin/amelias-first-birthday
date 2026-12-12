"""The memory timeline (FR-W5): who may write it, and what order it reads in."""
import shutil
import tempfile
from io import BytesIO

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.urls import reverse
from PIL import Image
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Memory

User = get_user_model()

MEMORIES = reverse("memories")
MEDIA = tempfile.mkdtemp(prefix="olb-memories-")


def tearDownModule():  # noqa: N802 - unittest's own spelling
    shutil.rmtree(MEDIA, ignore_errors=True)


def a_photo() -> BytesIO:
    image = Image.new("RGB", (300, 200), (200, 67, 79))
    buffer = BytesIO()
    image.save(buffer, format="JPEG")
    buffer.seek(0)
    buffer.name = "memory.jpg"
    return buffer


@override_settings(MEDIA_ROOT=MEDIA)
class MemoryTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(email="memories@invalid.test", password="x" * 14)
        Memory.objects.create(
            age_label_en="6 months",
            happened_on="2026-06-10",
            title_en="First taste of strawberry",
        )
        Memory.objects.create(
            age_label_en="Day one",
            happened_on="2025-12-13",
            title_en="Hello, little berry",
        )

    def test_a_guest_can_read_the_timeline(self):
        response = self.client.get(MEMORIES)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)

    def test_it_reads_forwards_from_the_day_she_arrived(self):
        # Every other list in this project is newest-first. A first year is
        # a story, and a story starts at the beginning.
        titles = [row["title_en"] for row in self.client.get(MEMORIES).data]
        self.assertEqual(titles, ["Hello, little berry", "First taste of strawberry"])

    def test_an_unpublished_memory_is_invisible_to_a_guest(self):
        Memory.objects.filter(age_label_en="Day one").update(published=False)
        titles = [row["title_en"] for row in self.client.get(MEMORIES).data]
        self.assertNotIn("Hello, little berry", titles)

    def test_an_admin_sees_the_unpublished_one(self):
        Memory.objects.filter(age_label_en="Day one").update(published=False)
        self.client.force_authenticate(self.admin)
        titles = [row["title_en"] for row in self.client.get(MEMORIES).data]
        self.assertIn("Hello, little berry", titles)

    def test_a_guest_cannot_add_a_memory(self):
        response = self.client.post(
            MEMORIES,
            {"age_label_en": "Mine", "happened_on": "2026-01-01", "title_en": "Mine"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_an_admins_photo_goes_through_the_same_pipeline_a_guests_does(self):
        # A family photo of a baby carries the same GPS in its EXIF as any
        # other, and this one is going on a public page.
        self.client.force_authenticate(self.admin)
        response = self.client.post(
            MEMORIES,
            {
                "age_label_en": "3 months",
                "happened_on": "2026-03-01",
                "title_en": "Her first big smile",
                "photo": a_photo(),
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        memory = Memory.objects.get(title_en="Her first big smile")
        self.assertTrue(memory.thumbnail)
        self.assertTrue(memory.original)
        self.assertEqual((memory.width, memory.height), (300, 200))

    def test_deleting_a_memory_takes_its_files_with_it(self):
        import os

        self.client.force_authenticate(self.admin)
        self.client.post(
            MEMORIES,
            {
                "age_label_en": "3 months",
                "happened_on": "2026-03-01",
                "title_en": "Her first big smile",
                "photo": a_photo(),
            },
            format="multipart",
        )
        memory = Memory.objects.get(title_en="Her first big smile")
        kept = [memory.original.path, memory.photo.path, memory.thumbnail.path]
        self.client.delete(reverse("memory-detail", args=[memory.pk]))
        for path in kept:
            self.assertFalse(os.path.exists(path))
