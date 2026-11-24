"""The guest list (FR-A2) and the name key the gallery check depends on."""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Guest, name_key

User = get_user_model()


class NameKeyTests(APITestCase):
    def test_case_spacing_and_accents_all_fold_to_one_key(self):
        for typed in ("Neema Mushi", "neema  mushi", "NEEMA MUSHI", " Neema\tMushi "):
            self.assertEqual(name_key(typed), name_key("Neema Mushi"), typed)
        self.assertEqual(name_key("Zoé"), name_key("Zoe"))
        self.assertEqual(name_key("O'Brien"), name_key("O Brien"))

    def test_find_matches_however_the_guest_types_it(self):
        guest = Guest.objects.create(name="Neema Mushi")
        self.assertEqual(Guest.find("  NEEMA   mushi "), guest)
        self.assertIsNone(Guest.find("Someone Else"))
        self.assertIsNone(Guest.find(""))


class GuestApiTests(APITestCase):
    def setUp(self):
        self.client.force_authenticate(User.objects.create_user(email="a@b.c", password="x"))

    def test_the_list_needs_a_token(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(reverse("guest-list")).status_code, status.HTTP_401_UNAUTHORIZED)

    def test_adding_a_guest_normalises_the_name_and_starts_them_unopened(self):
        res = self.client.post(reverse("guest-list"), {"name": "  Baraka   Mushi ", "group": "family"})

        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["name"], "Baraka Mushi")
        self.assertFalse(res.data["gallery_opened"])
        self.assertEqual(res.data["upload_count"], 0)
        self.assertEqual(res.data["group"], "family")

    def test_an_empty_name_is_refused(self):
        res = self.client.post(reverse("guest-list"), {"name": "   "})
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_a_duplicate_name_is_refused_with_a_reason(self):
        Guest.objects.create(name="Neema Mushi")

        res = self.client.post(reverse("guest-list"), {"name": "neema mushi"})

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Neema Mushi", str(res.data["name"]))
        # The dashboard translates from these two, rather than echoing English.
        self.assertEqual(res.data["code"][0], "duplicate_name")
        self.assertEqual(res.data["clashes_with"][0], "Neema Mushi")

    def test_renaming_a_guest_does_not_clash_with_itself(self):
        guest = Guest.objects.create(name="Neema Mushi")

        res = self.client.patch(reverse("guest-detail", args=[guest.pk]), {"group": "friends"})

        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_search_matches_part_of_a_name(self):
        Guest.objects.create(name="Neema Mushi")
        Guest.objects.create(name="Grace Lyimo")

        res = self.client.get(reverse("guest-list"), {"search": "lyimo"})

        self.assertEqual([g["name"] for g in res.data["results"]], ["Grace Lyimo"])
