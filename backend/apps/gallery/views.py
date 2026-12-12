"""
The gallery (FR-W6, FR-W7), screens W4 and W5.

Three things happen here: a name is checked against the guest list, approved
photographs are listed, and a guest adds one.

**Every one of the three checks the name.** The design draws the check as a
screen you pass through once, and a screen is not a check — the list and the
upload endpoints are reachable without ever loading it. See the note at the
top of `models.py` for how much this is and is not worth.
"""
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.generics import DestroyAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.games.photo_hunt.models import HuntEntry
from apps.guests.models import Guest
from apps.moderation import Status

from .models import Album, GalleryPhoto
from .serializers import PhotoSerializer, UploadSerializer


def _guest_or_refuse(name: str) -> Guest:
    guest = Guest.find(name or "")
    if guest is None:
        raise ValidationError(
            {
                "name": ["We could not find that name on the guest list."],
                "code": ["name_not_found"],
            }
        )
    return guest


class OpenGallery(APIView):
    """
    `/api/gallery/open/` — screen W4's "Open the gallery".

    Answers with the spelling from the guest list rather than what was typed,
    so screen W5's "Hi, Neema" greets them the way the family wrote their
    name. It also stamps when this name first opened the gallery, which is a
    column on the admin's guest list (screen AD2).
    """

    permission_classes = (AllowAny,)

    def post(self, request):
        guest = _guest_or_refuse(request.data.get("name", ""))
        if guest.gallery_opened_at is None:
            Guest.objects.filter(pk=guest.pk).update(gallery_opened_at=timezone.now())
        return Response({"name": guest.name, "group": guest.group})


class Photos(APIView):
    """
    `/api/gallery/photos/` — the grid on screen W5.

    `?name=` is the gate and `?album=` is the chip. Approved photographs only,
    plus the hunt's approved entries under the photo-hunt album: those are
    already approved photographs of this party, and a guest looking at the
    gallery has no reason to care which screen they arrived through.
    """

    permission_classes = (AllowAny,)

    def get(self, request):
        guest = _guest_or_refuse(request.query_params.get("name", ""))
        album = request.query_params.get("album", "")

        # Each entry is paired with the instant it was taken, because the two
        # sources render their timestamps differently and sorting the
        # rendered strings would put "…Z" and "…+00:00" in an order neither
        # of them means.
        dated: list[tuple[object, dict]] = []
        if album != Album.PHOTO_HUNT:
            rows = list(GalleryPhoto.approved())
            if album in Album.values:
                rows = [row for row in rows if row.album == album]
            dated.extend(zip([row.created_at for row in rows], PhotoSerializer(rows, many=True).data))

        if album in ("", Album.PHOTO_HUNT):
            dated.extend(self.hunt_photos())

        dated.sort(key=lambda pair: pair[0], reverse=True)
        photos = [payload for _, payload in dated]
        return Response(
            {
                "photos": photos,
                "name": guest.name,
                # The design's "2 of your photos are waiting for approval".
                "waiting": GalleryPhoto.waiting_for(guest.lookup_key),
            }
        )

    def hunt_photos(self) -> list[tuple[object, dict]]:
        """
        The hunt's approved entries, in the gallery's own shape, each paired
        with when it was taken.

        Read where they live rather than copied in: two rows for one
        photograph could disagree about whether it is approved, and the one
        that disagreed would be the one on screen.
        """
        return [
            (
                entry.submitted_at,
                {
                    "id": -entry.pk,  # negative, so it cannot collide with a gallery id
                    "album": Album.PHOTO_HUNT,
                    "caption": entry.mission.title_en,
                    "author_name": entry.credited_to,
                    "photo_url": entry.photo.url if entry.photo else "",
                    "thumbnail_url": entry.thumbnail.url if entry.thumbnail else "",
                    "original_url": (
                        entry.original.url
                        if entry.original
                        else entry.photo.url
                        if entry.photo
                        else ""
                    ),
                    "width": entry.width,
                    "height": entry.height,
                    "status": Status.APPROVED,
                    "created_at": entry.submitted_at,
                },
            )
            for entry in HuntEntry.objects.filter(status=HuntEntry.Status.APPROVED).select_related(
                "mission", "team"
            )
        ]

    def post(self, request):
        serializer = UploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        photo = serializer.save()
        return Response(
            {
                "photo": PhotoSerializer(photo).data,
                "waiting": GalleryPhoto.waiting_for(photo.author_key),
            },
            status=201,
        )


class PhotoDetail(DestroyAPIView):
    """Delete a photograph outright. Admin only."""

    queryset = GalleryPhoto.objects.all()
    serializer_class = PhotoSerializer

    def destroy(self, request, *args, **kwargs):
        photo = self.get_object()
        photo.original.delete(save=False)
        photo.photo.delete(save=False)
        photo.thumbnail.delete(save=False)
        photo.delete()
        return Response(status=204)
