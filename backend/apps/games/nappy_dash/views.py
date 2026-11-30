"""
Nappy Dash endpoints (FR-H2).

Reading the board is public: it is names and times, the TV display shows it
across the room, and a TV window should not have to hold a token to render.
Recording and deleting an attempt is an admin's job, since any admin may host
(FR-H1).
"""
from rest_framework.generics import DestroyAPIView, ListCreateAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.events.views import ReadPublicWriteAdmin

from .models import NappyAttempt
from .serializers import NappyAttemptSerializer, leaderboard_payload


class Leaderboard(APIView):
    """
    `/api/games/nappy-dash/leaderboard/` — each changer's best run.

    The TV reads this once on load and then follows the host over the
    WebSocket, so a TV that is refreshed mid-party comes back with the board
    already filled rather than empty until the next attempt lands.
    """

    permission_classes = (ReadPublicWriteAdmin,)

    def get(self, request):
        return Response(leaderboard_payload())


class Attempts(ListCreateAPIView):
    """
    `/api/games/nappy-dash/attempts/` — the full history, newest first.

    Creating one answers with the attempt *and* the recomputed board, because
    the host screen needs both and two requests could show them disagreeing.
    """

    serializer_class = NappyAttemptSerializer
    queryset = NappyAttempt.objects.order_by("-recorded_at")
    pagination_class = None  # a party's worth of attempts is tens of rows

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)
        return Response(
            {"attempt": serializer.data, **leaderboard_payload()},
            status=201,
        )


class AttemptDetail(DestroyAPIView):
    """
    `/api/games/nappy-dash/attempts/<id>/` — undo one.

    Stop gets pressed by accident, and a wrong time on the TV is worse than a
    missing one. Deleting answers with the board as it now stands.
    """

    queryset = NappyAttempt.objects.all()
    serializer_class = NappyAttemptSerializer

    def destroy(self, request, *args, **kwargs):
        self.perform_destroy(self.get_object())
        return Response(leaderboard_payload())
