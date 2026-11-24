"""Account routes. Mounted under `/api/auth/` by config.urls (SRS 8.1)."""
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import Me, SignIn

urlpatterns = [
    path("token/", SignIn.as_view(), name="sign-in"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("me/", Me.as_view(), name="me"),
]
