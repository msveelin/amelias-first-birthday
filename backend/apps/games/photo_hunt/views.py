"""
Photo hunt endpoints (FR-H5).

The permissions here run the opposite way from the rest of the API, and that is
the point. Elsewhere reading is public and writing is an admin's. Here a guest
with no sign-in has to be able to *send* a photograph, and nobody but the host
may *read* the ones waiting — a list of pending photos is exactly what the
design's "nothing is public until approved" rule is about.

So: missions and the board are public to read, submitting is public to write,
and the review queue is admin-only in both directions.
"""
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.generics import (
    DestroyAPIView,
    ListCreateAPIView,
    RetrieveUpdateDestroyAPIView,
)
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.events.views import ReadPublicWriteAdmin
from apps.guests.models import name_key

from ..models import Team
from .models import HuntEntry, HuntMission
from .serializers import (
    EntrySerializer,
    MissionSerializer,
    SubmissionSerializer,
    board_payload,
    missions_for,
)


class SubmitPublicReadAdmin(IsAuthenticated):
    """
    Anyone may send a photo in; only an admin may look through them.

    The inverse of `ReadPublicWriteAdmin`, and deliberately so: see the note at
    the top of this module.
    """

    def has_permission(self, request, view) -> bool:
        if request.method in ("POST", "OPTIONS"):
            return True
        return super().has_permission(request, view)


class Missions(ListCreateAPIView):
    """`/api/games/photo-hunt/missions/` — the hunt's list of things to find."""

    serializer_class = MissionSerializer
    permission_classes = (ReadPublicWriteAdmin,)
    pagination_class = None  # the design draws five; a hunt is not a hundred

    def get_queryset(self):
        missions = HuntMission.objects.all()
        if not self.request.user.is_authenticated:
            # A guest has no use for a mission that has been switched off, and
            # no business knowing it exists.
            missions = missions.filter(active=True)
        return missions


class MissionDetail(RetrieveUpdateDestroyAPIView):
    queryset = HuntMission.objects.all()
    serializer_class = MissionSerializer


class Board(APIView):
    """
    `/api/games/photo-hunt/board/` — the leaderboard and the approved photos.

    Public: the television shows it across the room and should not hold a
    token, exactly as the other games' boards.
    """

    permission_classes = ()
    authentication_classes = ()

    def get(self, request):
        return Response(board_payload())


class Mine(APIView):
    """
    `/api/games/photo-hunt/mine/` — screen A6, for one hunter.

    `?name=` is who is asking and `?team=` is who they are playing for. Neither
    is proof of anything, and neither needs to be: the answer is a list of
    missions and the state of that hunter's own photos. The photographs
    themselves are not in it.
    """

    permission_classes = ()
    authentication_classes = ()

    def get(self, request):
        name = request.query_params.get("name", "")
        team_id: int | None = None
        raw_team = request.query_params.get("team", "")
        if raw_team:
            try:
                team_id = Team.objects.values_list("pk", flat=True).get(pk=int(raw_team))
            except (ValueError, Team.DoesNotExist):
                raise ValidationError(
                    {"team": ["No such team."], "code": ["unknown_team"]}
                ) from None

        rows = missions_for(name_key(name), team_id)
        done = sum(1 for row in rows if row["status"] == HuntEntry.Status.APPROVED)
        waiting = sum(1 for row in rows if row["status"] == HuntEntry.Status.WAITING)
        return Response(
            {
                "missions": rows,
                "approved": done,
                "waiting": waiting,
                # What the header pill shows: this hunter's own points, which
                # is the leaderboard's arithmetic applied to one row.
                "points": sum(row["points"] for row in rows),
                "to_go": len(rows) - done - waiting,
            }
        )


class Entries(ListCreateAPIView):
    """
    `/api/games/photo-hunt/entries/` — send a photo in, or read the queue.

    `?status=waiting` narrows the host's grid. Creating one answers with the
    entry and the board, so a guest's phone learns its new state in one round
    trip and the host's screen can refresh from the same shape of answer.
    """

    permission_classes = (SubmitPublicReadAdmin,)
    pagination_class = None

    def get_serializer_class(self):
        return SubmissionSerializer if self.request.method == "POST" else EntrySerializer

    def get_queryset(self):
        entries = HuntEntry.objects.select_related("mission", "team")
        status = self.request.query_params.get("status", "")
        if status in HuntEntry.Status.values:
            entries = entries.filter(status=status)
        return entries

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        entry = serializer.save()
        return Response({"entry": EntrySerializer(entry).data, **board_payload()}, status=201)


class EntryReview(APIView):
    """
    `/api/games/photo-hunt/entries/<id>/review/` — the host's Approve or Reject.

    The points are taken from the mission at the moment of approval and stored
    on the entry, so re-pricing a mission afterwards cannot rewrite the party.
    Rejecting an already-approved photo takes its points back, which is what
    makes a mis-tap undoable.
    """

    def post(self, request, pk: int):
        decision = request.data.get("decision", "")
        if decision not in ("approve", "reject"):
            raise ValidationError({"decision": ["Approve or reject."], "code": ["unknown_decision"]})

        try:
            entry = HuntEntry.objects.select_related("mission").get(pk=pk)
        except HuntEntry.DoesNotExist:
            raise ValidationError({"detail": ["No such photo."], "code": ["not_found"]}) from None

        if decision == "approve":
            entry.status = HuntEntry.Status.APPROVED
            entry.points = entry.mission.points
        else:
            entry.status = HuntEntry.Status.REJECTED
            entry.points = 0

        entry.reviewed_at = timezone.now()
        entry.reviewed_by = request.user
        entry.save()
        return Response({"entry": EntrySerializer(entry).data, **board_payload()})


class EntryDetail(DestroyAPIView):
    """Delete a photo outright — the answer to one that should not be kept."""

    queryset = HuntEntry.objects.all()
    serializer_class = EntrySerializer

    def destroy(self, request, *args, **kwargs):
        entry = self.get_object()
        # The files go with the row. Django stopped deleting them for us in 1.3
        # and the alternative is a media folder that only ever grows.
        entry.original.delete(save=False)
        entry.photo.delete(save=False)
        entry.thumbnail.delete(save=False)
        entry.delete()
        return Response(board_payload())
