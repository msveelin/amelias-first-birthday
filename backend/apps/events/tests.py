"""The one event row (FR-A5)."""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Event, ScheduleItem

User = get_user_model()


class EventTests(APITestCase):
    def test_reading_gives_the_srs_details(self):
        res = self.client.get(reverse("event-detail"))

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["child_name"], "Amelia")
        self.assertEqual(res.data["city"], "Arusha")
        self.assertEqual(Event.objects.count(), 1)

    def test_the_row_is_recreated_from_the_seed_if_it_is_ever_lost(self):
        """The sample-schedule migration creates it; this covers a bare database."""
        ScheduleItem.objects.all().delete()
        Event.objects.all().delete()

        res = self.client.get(reverse("event-detail"))

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["child_name"], "Amelia")
        self.assertEqual(Event.objects.count(), 1)

    def test_a_guest_may_read_it_but_not_change_it(self):
        self.assertEqual(self.client.get(reverse("event-detail")).status_code, status.HTTP_200_OK)

        res = self.client.patch(reverse("event-detail"), {"city": "Moshi"})
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_an_admin_may_change_it(self):
        self.client.force_authenticate(User.objects.create_user(email="a@b.c", password="x"))

        res = self.client.patch(reverse("event-detail"), {"venue_name": "The garden tents"})

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(Event.current().venue_name, "The garden tents")

    def test_it_cannot_fork_into_a_second_party(self):
        Event.current()
        Event(**Event.seed()).save()
        self.assertEqual(Event.objects.count(), 1)


class ScheduleTests(APITestCase):
    """The party schedule (FR-W1)."""

    def setUp(self):
        self.admin = User.objects.create_user(email="a@b.c", password="x")

    def test_a_guest_may_read_the_schedule_without_signing_in(self):
        res = self.client.get(reverse("schedule-list"))

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        # The sample lines from the design ship as a starting point, moved
        # to the afternoon the party actually runs (events 0005).
        self.assertEqual(res.data[0]["at"], "13:00")
        self.assertEqual(res.data[0]["title_en"], "Welcome to the garden")

    def test_the_whole_schedule_comes_back_unpaginated(self):
        res = self.client.get(reverse("schedule-list"))
        self.assertIsInstance(res.data, list)
        self.assertEqual(len(res.data), ScheduleItem.objects.count())

    def test_a_guest_may_not_add_to_it(self):
        res = self.client.post(reverse("schedule-list"), {"at": "15:00", "title_en": "Fireworks"})
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_an_admin_adds_a_line_and_it_sorts_by_time(self):
        self.client.force_authenticate(self.admin)

        res = self.client.post(
            reverse("schedule-list"),
            {"at": "11:15", "title_en": "Group photo", "title_sw": "Picha ya pamoja"},
        )

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        times = [item["at"] for item in self.client.get(reverse("schedule-list")).data]
        self.assertEqual(times, sorted(times))
        self.assertIn("11:15", times)

    def test_a_line_belongs_to_the_one_event(self):
        self.client.force_authenticate(self.admin)
        self.client.post(reverse("schedule-list"), {"at": "11:15", "title_en": "Group photo"})
        self.assertEqual(ScheduleItem.objects.get(title_en="Group photo").event_id, 1)

    def test_a_title_is_required(self):
        self.client.force_authenticate(self.admin)
        res = self.client.post(reverse("schedule-list"), {"at": "11:15", "title_en": "  "})
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_an_admin_may_delete_a_line(self):
        self.client.force_authenticate(self.admin)
        item = ScheduleItem.objects.first()

        res = self.client.delete(reverse("schedule-detail", args=[item.pk]))

        self.assertEqual(res.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(ScheduleItem.objects.filter(pk=item.pk).exists())


class QrTests(APITestCase):
    """The printed cards (delivery step 3)."""

    def test_it_refuses_until_the_site_address_is_set(self):
        res = self.client.get(reverse("qr-code", args=["arcade"]))

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "site_base_url_missing")

    def test_it_draws_a_code_for_a_known_target(self):
        event = Event.current()
        event.site_base_url = "https://ourlittleberry.site"
        event.save()

        res = self.client.get(reverse("qr-code", args=["arcade"]))

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res["Content-Type"], "image/svg+xml")
        self.assertIn(b"<svg", res.content)

    def test_the_code_encodes_exactly_the_target_url(self):
        """
        A QR code that scans to the wrong place still looks perfectly fine on
        screen, so compare the drawing against one built from the URL we meant.
        """
        from .qr import svg_for

        event = Event.current()
        event.site_base_url = "https://ourlittleberry.site"
        event.save()

        res = self.client.get(reverse("qr-code", args=["schedule"]))

        self.assertEqual(res.content, svg_for("https://ourlittleberry.site/schedule"))
        self.assertNotEqual(res.content, svg_for("https://ourlittleberry.site/gallery"))

    def test_two_targets_do_not_draw_the_same_code(self):
        event = Event.current()
        event.site_base_url = "https://ourlittleberry.site"
        event.save()

        schedule = self.client.get(reverse("qr-code", args=["schedule"])).content
        arcade = self.client.get(reverse("qr-code", args=["arcade"])).content

        self.assertNotEqual(schedule, arcade)

    def test_an_unknown_target_is_refused(self):
        event = Event.current()
        event.site_base_url = "https://ourlittleberry.site"
        event.save()

        res = self.client.get(reverse("qr-code", args=["somewhere-else"]))

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(res.data["code"][0], "unknown_target")

    def test_a_target_url_cannot_be_pointed_at_another_site(self):
        """The query string has no say in it: the path comes from the list."""
        from .qr import QR_TARGETS, target_url

        self.assertEqual(
            target_url("https://ourlittleberry.site/", "schedule"),
            "https://ourlittleberry.site/schedule",
        )
        self.assertNotIn("evil.test", "".join(QR_TARGETS.values()))
