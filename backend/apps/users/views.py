from rest_framework.generics import RetrieveAPIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import AdminSerializer, BerryTokenSerializer


class SignIn(TokenObtainPairView):
    """`POST /api/auth/token/` — email and password in, a JWT pair out (FR-A1)."""

    serializer_class = BerryTokenSerializer


class Me(RetrieveAPIView):
    """`GET /api/auth/me/` — lets the dashboard check a stored token is still good."""

    serializer_class = AdminSerializer

    def get_object(self):
        return self.request.user
