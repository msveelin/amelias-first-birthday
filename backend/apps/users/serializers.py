"""Sign-in and the signed-in account (FR-A1)."""
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import User


class AdminSerializer(serializers.ModelSerializer):
    """What the dashboard needs to know about whoever is signed in."""

    name = serializers.CharField(source="get_short_name", read_only=True)

    class Meta:
        model = User
        fields = ("id", "email", "display_name", "name")
        read_only_fields = fields


class BerryTokenSerializer(TokenObtainPairSerializer):
    """
    The token pair, plus the account itself.

    The dashboard can then show who is signed in without a second request on
    every page load.
    """

    def validate(self, attrs):
        data = super().validate(attrs)
        data["admin"] = AdminSerializer(self.user).data
        return data
