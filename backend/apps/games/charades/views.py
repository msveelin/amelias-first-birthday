"""
Charades endpoints (FR-H3).

The scoreboard is public, because the TV shows it across the room and a
television should not have to hold a token. Drawing a prompt and recording a
round are an admin's job.

**Prompts are never served to an unauthenticated caller.** They reach the
performer's phone over the session socket, addressed to the performer alone;
a public endpoint handing out the current prompt would undo that entirely.
"""
from rest_framework.exceptions import ValidationError
from rest_framework.generics import DestroyAPIView, ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.events.views import ReadPublicWriteAdmin

from ..models import Team
from ..serializers import TeamSerializer
from .models import CharadesPrompt, CharadesRound, Category, Difficulty
from .serializers import PromptSerializer, RoundSerializer, scoreboard_payload


class Teams(ListCreateAPIView):
    """`/api/games/teams/` — the party's teams and their scores."""

    serializer_class = TeamSerializer
    permission_classes = (ReadPublicWriteAdmin,)
    pagination_class = None  # a party has three or four teams

    def get_queryset(self):
        return Team.objects.all()

    def list(self, request, *args, **kwargs):
        # Straight from the scoreboard, so the score is the sum of the rounds
        # rather than whatever a serializer could be talked into reporting.
        return Response(scoreboard_payload()["teams"])


class TeamDetail(RetrieveUpdateDestroyAPIView):
    queryset = Team.objects.all()
    serializer_class = TeamSerializer


class Categories(APIView):
    """
    `/api/games/charades/categories/` — what there is to act out.

    Counts per difficulty, so the host screen can show a category with nothing
    left in it as unavailable instead of offering a round it cannot start.
    """

    def get(self, request):
        counts = {
            category: {difficulty: 0 for difficulty in Difficulty.values}
            for category in Category.values
        }
        for prompt in CharadesPrompt.objects.values("category", "difficulty"):
            counts[prompt["category"]][prompt["difficulty"]] += 1
        return Response(
            [{"code": category, "counts": counts[category]} for category in Category.values]
        )


class Draw(APIView):
    """
    `/api/games/charades/draw/` — the next prompt for a category and difficulty.

    Admin only, and `no-store`: this is the one piece of the game that has to
    stay off every screen but the performer's.
    """

    def get(self, request):
        category = request.query_params.get("category", "")
        difficulty = request.query_params.get("difficulty", "")

        if category not in Category.values:
            raise ValidationError({"category": ["Unknown category."], "code": ["unknown_category"]})
        if difficulty not in Difficulty.values:
            raise ValidationError(
                {"difficulty": ["Unknown difficulty."], "code": ["unknown_difficulty"]}
            )

        prompt = CharadesPrompt.draw(category, difficulty)
        if prompt is None:
            raise ValidationError(
                {
                    "category": ["There are no prompts in that category at that difficulty yet."],
                    "code": ["no_prompts"],
                }
            )

        response = Response(PromptSerializer(prompt).data)
        response["Cache-Control"] = "no-store"
        return response


class Prompts(ListCreateAPIView):
    """
    `/api/games/charades/prompts/` — the prompt bank, for screen AD4.

    **Admin only to read, unlike every other game's content.** Heads Up words
    and hunt missions are public because the guest holding the phone is meant
    to see them; a charades prompt is the one thing in this app that stops
    being a game the moment the wrong person reads it. The drawing endpoint
    above goes to lengths to keep it off every screen but the performer's,
    and a public list of all 63 would make that pointless.
    """

    serializer_class = PromptSerializer
    queryset = CharadesPrompt.objects.all()
    #: Unpaginated. The whole bank is a few hundred rows at most, the
    #: config screen (AD4) shows it as one editable table, and a client that
    #: asked for page one of a word bank would quietly offer to edit the
    #: first fifty words and hide the rest.
    pagination_class = None

    def get_queryset(self):
        prompts = CharadesPrompt.objects.all()
        category = self.request.query_params.get("category", "")
        if category in Category.values:
            prompts = prompts.filter(category=category)
        return prompts


class PromptDetail(RetrieveUpdateDestroyAPIView):
    """Admin only, for the same reason."""

    queryset = CharadesPrompt.objects.all()
    serializer_class = PromptSerializer


class Rounds(ListCreateAPIView):
    """
    `/api/games/charades/rounds/` — the record of what happened.

    Creating one answers with the recomputed scoreboard, so the host screen and
    the TV cannot end up showing different totals.
    """

    serializer_class = RoundSerializer
    queryset = CharadesRound.objects.select_related("team")
    pagination_class = None

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(recorded_by=request.user)
        return Response({"round": serializer.data, **scoreboard_payload()}, status=201)


class RoundDetail(DestroyAPIView):
    """Undo a round the host awarded by mistake."""

    queryset = CharadesRound.objects.all()
    serializer_class = RoundSerializer

    def destroy(self, request, *args, **kwargs):
        self.perform_destroy(self.get_object())
        return Response(scoreboard_payload())

