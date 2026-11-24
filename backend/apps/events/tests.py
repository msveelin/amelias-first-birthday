"""The one event row (FR-A5)."""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Event

User = get_user_model()


class EventTests(APITestCase):
    def test_first_read_creates_the_row_from_the_srs_details(self):
        self.assertFalse(Event.objects.exists())

        res = self.client.get(reverse("event-detail"))

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["child_name"], "Amelia")
        self.assertEqual(res.data["city"], "Arusha")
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
