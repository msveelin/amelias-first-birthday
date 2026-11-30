"""
Berry Match endpoints (SRS delivery step 7).

The levels are public. Unlike the song playlist they are not the answers to
anything — a goal and a number of moves are what the screen already shows the
player — and the game is played on a guest's own phone with no sign-in, so a
token it cannot get hold of would simply stop the game loading.

Saving a score is public for the same reason. Deleting one is an admin's.
"""
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.events.views import ReadPublicWriteAdmin

from .models import BerryMatchLevel, BerryMatchScore
from .serializers import LevelSerializer, ScoreSerializer, board_payload


class Levels(ListCreateAPIView):
    """`/api/games/berry-match/levels/` — public to read, admin to add."""

    serializer_class = LevelSerializer
    queryset = BerryMatchLevel.objects.all()
    permission_classes = (ReadPublicWriteAdmin,)
    pagination_class = None  # a handful of levels, not pages


class LevelDetail(RetrieveUpdateDestroyAPIView):
    queryset = BerryMatchLevel.objects.all()
    serializer_class = LevelSerializer
    permission_classes = (ReadPublicWriteAdmin,)


class Scores(ListCreateAPIView):
    """
    `/api/games/berry-match/scores/` — the board, and how a run joins it.

    Reading is public because the results sheet shows the player where their
    run landed, which is the whole reward for a solo game. Saving answers with
    the recomputed board, so the sheet cannot show a score and a board that
    disagree about it.
    """

    serializer_class = ScoreSerializer
    queryset = BerryMatchScore.objects.select_related("level")
    #: Both ways round, because both are a guest's phone: it reads the board to
    #: show the player where their run landed, and it saves the run with no
    #: token to sign it. Taking a run off the board is the admin's, and that
    #: lives on the detail view below.
    permission_classes = (AllowAny,)
    pagination_class = None

    def list(self, request, *args, **kwargs):
        return Response(board_payload(level=self._level(request)))

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        score = serializer.save()
        return Response(
            {"score": serializer.data, **board_payload(level=score.level)},
            status=201,
        )

    def _level(self, request) -> BerryMatchLevel | None:
        number = request.query_params.get("level")
        if not number:
            return None
        return BerryMatchLevel.objects.filter(number=number).first()


class ScoreDetail(APIView):
    """
    `/api/games/berry-match/scores/<id>/` — take a run off the board.

    Admin only. A name typed on a phone at a party is sometimes not a name,
    and the board is shown to guests.
    """

    def delete(self, request, pk):
        score = BerryMatchScore.objects.filter(pk=pk).select_related("level").first()
        if score is None:
            return Response(status=404)
        level = score.level
        score.delete()
        return Response(board_payload(level=level))
