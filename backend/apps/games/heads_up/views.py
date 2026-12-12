"""
Berry Heads Up endpoints (screens A4 and A5).

Everything a guest's phone needs is public, because a guest's phone holds no
token. That includes the deck — and unlike the charades prompt, there is
nothing to protect here: the player cannot see the word, their forehead is
pointing at it. Hiding it would be hiding it from the only people meant to
read it.
"""
from rest_framework.exceptions import ValidationError
from rest_framework.generics import DestroyAPIView, ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.events.views import ReadPublicWriteAdmin

from .models import Category, Difficulty, HeadsUpScore, HeadsUpWord, rules_payload
from .serializers import ScoreSerializer, WordSerializer, board_payload


class Rules(APIView):
    """`/api/games/heads-up/rules/` — the scoring rule and the round lengths."""

    permission_classes = (AllowAny,)

    def get(self, request):
        return Response(rules_payload())


class Categories(APIView):
    """
    `/api/games/heads-up/categories/` — the ten chips, and what is in them.

    The counts are what let the setup screen show an empty category as
    unavailable instead of offering a round it cannot deal.
    """

    permission_classes = (AllowAny,)

    def get(self, request):
        return Response(HeadsUpWord.stock())


class Deck(APIView):
    """
    `/api/games/heads-up/deck/` — a round's worth of words.

    `no-store`, not for secrecy but for freshness: a deck is shuffled per
    round, and a cached one would deal the same words twice in a row to the
    two players who happen to pick the same category.
    """

    permission_classes = (AllowAny,)

    def get(self, request):
        category = request.query_params.get("category", "")
        difficulty = request.query_params.get("difficulty", "")

        if category not in Category.values:
            raise ValidationError({"category": ["Unknown category."], "code": ["unknown_category"]})
        if difficulty not in Difficulty.values:
            raise ValidationError(
                {"difficulty": ["Unknown difficulty."], "code": ["unknown_difficulty"]}
            )

        words = HeadsUpWord.deck(category, difficulty)
        if not words:
            raise ValidationError(
                {"category": ["There are no words in that category yet."], "code": ["no_words"]}
            )

        response = Response(
            {
                "category": category,
                "difficulty": difficulty,
                "words": WordSerializer(words, many=True).data,
            }
        )
        response["Cache-Control"] = "no-store"
        return response


class Words(ListCreateAPIView):
    """The word bank. Readable by anyone, editable by an admin (screen AD4)."""

    serializer_class = WordSerializer
    permission_classes = (ReadPublicWriteAdmin,)
    #: Unpaginated. The whole bank is a few hundred rows at most, the
    #: config screen (AD4) shows it as one editable table, and a client that
    #: asked for page one of a word bank would quietly offer to edit the
    #: first fifty words and hide the rest.
    pagination_class = None

    def get_queryset(self):
        words = HeadsUpWord.objects.all()
        category = self.request.query_params.get("category", "")
        if category in Category.values:
            words = words.filter(category=category)
        return words


class WordDetail(RetrieveUpdateDestroyAPIView):
    queryset = HeadsUpWord.objects.all()
    serializer_class = WordSerializer


class Scores(ListCreateAPIView):
    """
    `/api/games/heads-up/scores/` — the board, and saving a round to it.

    Public in both directions, as Berry Match and Dino Run are: the phone that
    played the round has no sign-in, so if it cannot save without one there is
    no board. Taking a row off is an admin's job.
    """

    serializer_class = ScoreSerializer
    permission_classes = (AllowAny,)
    pagination_class = None

    def get_queryset(self):
        return HeadsUpScore.objects.all()

    def list(self, request, *args, **kwargs):
        return Response(board_payload())

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"score": serializer.data, **board_payload()}, status=201)


class ScoreDetail(DestroyAPIView):
    """Take a round off the board. Admin only, as with the other games."""

    queryset = HeadsUpScore.objects.all()
    serializer_class = ScoreSerializer

    def destroy(self, request, *args, **kwargs):
        self.perform_destroy(self.get_object())
        return Response(board_payload())
