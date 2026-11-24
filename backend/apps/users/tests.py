"""Sign-in (FR-A1)."""
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class SignInTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email="joh@ourlittleberry.site", password="a-long-berry-password", display_name="Joh"
        )

    def test_right_password_returns_a_token_pair_and_the_account(self):
        res = self.client.post(
            reverse("sign-in"),
            {"email": "joh@ourlittleberry.site", "password": "a-long-berry-password"},
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn("access", res.data)
        self.assertIn("refresh", res.data)
        self.assertEqual(res.data["admin"]["name"], "Joh")

    def test_wrong_password_is_rejected(self):
        res = self.client.post(
            reverse("sign-in"),
            {"email": "joh@ourlittleberry.site", "password": "strawberry"},
        )
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_email_is_the_login_field_not_a_username(self):
        self.assertEqual(User.USERNAME_FIELD, "email")
        with self.assertRaises(ValueError):
            User.objects.create_user(email="", password="x")

    def test_me_needs_a_token(self):
        self.assertEqual(self.client.get(reverse("me")).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(self.admin)
        res = self.client.get(reverse("me"))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["email"], "joh@ourlittleberry.site")
