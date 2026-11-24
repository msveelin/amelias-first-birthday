from django.http import HttpResponse
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from .models import Event, ScheduleItem
from .qr import QR_TARGETS, svg_for, target_url
from .serializers import EventSerializer, ScheduleItemSerializer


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


class ScheduleList(ListCreateAPIView):
    """`/api/schedule/` — the party schedule (FR-W1). Public to read."""

    serializer_class = ScheduleItemSerializer
    permission_classes = (ReadPublicWriteAdmin,)
    pagination_class = None  # a party schedule is a handful of lines, not pages

    def get_queryset(self):
        return ScheduleItem.objects.filter(event=Event.current())


class ScheduleItemDetail(RetrieveUpdateDestroyAPIView):
    queryset = ScheduleItem.objects.all()
    serializer_class = ScheduleItemSerializer


class QrCode(APIView):
    """
    `/api/qr/<target>.svg` — a code for one of the printed cards.

    Public, because all it encodes is a public URL, and the TV screens point
    guests at these cards.

    Errors carry their `code` in a list, matching the shape DRF gives
    serializer errors, so every reader of this API unwraps the same way —
    DRF itself does not wrap errors raised from a view.
    """

    permission_classes = (ReadPublicWriteAdmin,)

    def get(self, request, target: str):
        if target not in QR_TARGETS:
            raise ValidationError({"target": ["Unknown target."], "code": ["unknown_target"]})

        base = Event.current().site_base_url
        if not base:
            # Refusing beats printing a sheet of codes that point nowhere.
            raise ValidationError(
                {
                    "site_base_url": [
                        "Set the site address on the event screen before printing QR codes."
                    ],
                    "code": ["site_base_url_missing"],
                }
            )

        svg = svg_for(target_url(base, target))
        response = HttpResponse(svg, content_type="image/svg+xml")
        response["Cache-Control"] = "no-store"  # it changes when the address does
        return response
