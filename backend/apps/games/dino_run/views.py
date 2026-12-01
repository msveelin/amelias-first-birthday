"""
Berry Dino Run endpoints (SRS delivery step 8).

All public except the delete, for the reasons Berry Match sets out: the game is
played on a guest's own phone with no sign-in, so an endpoint it cannot reach
without a token is an endpoint that stops the game loading. Taking a run off the
board is an admin's, because a name typed on a phone at a party is sometimes not
a name and the board is shown to guests.
"""
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import DinoRunScore, rules_payload
from .serializers import ScoreSerializer, board_payload


class Rules(APIView):
    """
    `/api/games/dino-run/rules/` — the scoring rule, for the engine.

    The HUD counts the score up during the run, so the browser has to know what
    a metre and a berry are worth. Serving the numbers instead of writing them
    out again in TypeScript means there is one copy of the rule, and the checks
    on a saved run cannot drift away from the arithmetic the game actually did.
    """

    permission_classes = (AllowAny,)

    def get(self, request):
        return Response(rules_payload())


class Scores(APIView):
    """
    `/api/games/dino-run/scores/` — the board, and how a run joins it.

    Saving answers with the recomputed board and the day's best, so the
    game-over sheet cannot show a score and a board that disagree about it.
    """

    permission_classes = (AllowAny,)

    def get(self, request):
        return Response(board_payload())

    def post(self, request):
        serializer = ScoreSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"score": serializer.data, **board_payload()}, status=201)


class ScoreDetail(APIView):
    """`/api/games/dino-run/scores/<id>/` — take a run off the board. Admin."""

    def delete(self, request, pk):
        score = DinoRunScore.objects.filter(pk=pk).first()
        if score is None:
            return Response(status=404)
        score.delete()
        return Response(board_payload())
