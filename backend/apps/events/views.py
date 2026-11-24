from rest_framework.generics import RetrieveUpdateAPIView
from rest_framework.permissions import IsAuthenticated

from .models import Event
from .serializers import EventSerializer


class ReadPublicWriteAdmin(IsAuthenticated):
    """Anyone may read the party details; only an admin may change them."""

    def has_permission(self, request, view) -> bool:
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return True
        return super().has_permission(request, view)


class EventDetail(RetrieveUpdateAPIView):
    """
    `/api/event/` — the single event row (FR-A5).

    The homepage reads it for the countdown and the date line, so it must work
    for a guest who has never signed in.
    """

    serializer_class = EventSerializer
    permission_classes = (ReadPublicWriteAdmin,)

    def get_object(self) -> Event:
        return Event.current()
