from rest_framework import filters
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView

from .models import Guest
from .serializers import GuestSerializer


class GuestList(ListCreateAPIView):
    """
    `/api/guests/` — the admin guest list (FR-A2), screen AD2.

    `?search=` matches the name and the note, which is what the search box
    above the table sends.
    """

    queryset = Guest.objects.all()
    serializer_class = GuestSerializer
    filter_backends = (filters.SearchFilter, filters.OrderingFilter)
    search_fields = ("name", "note")
    ordering_fields = ("name", "group", "upload_count", "gallery_opened_at")


class GuestDetail(RetrieveUpdateDestroyAPIView):
    """`/api/guests/<id>/` — the Edit link on each row."""

    queryset = Guest.objects.all()
    serializer_class = GuestSerializer
