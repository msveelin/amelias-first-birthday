"""
Guestbook, wishes and predictions (FR-W8, FR-W9, FR-W10).

Reading is public and shows **approved rows only**. Writing is public too —
there is no sign-in for a guest anywhere in this app — and what a guest
writes is invisible to everyone, including to other guests, until an admin
has approved it on screen AD3.

The one exception is a guest seeing their own submission come back from the
POST that made it. That is not a hole: they wrote it, they are looking at
their own phone, and a screen that answered "sent" with nothing to show would
leave them wondering whether it had been.
"""
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.events.views import ReadPublicWriteAdmin
from apps.moderation import Status

from .models import GuestbookEntry, Prediction, PredictionQuestion, Wish
from .serializers import (
    GuestbookSerializer,
    PredictionSerializer,
    QuestionSerializer,
    SealSerializer,
    WishSerializer,
)


class Guestbook(ListCreateAPIView):
    """`/api/guestbook/` — the approved notes, and signing it (screen W6)."""

    serializer_class = GuestbookSerializer
    permission_classes = (AllowAny,)
    pagination_class = None

    def get_queryset(self):
        return GuestbookEntry.approved()


class GuestbookDetail(RetrieveUpdateDestroyAPIView):
    """Admin only, for taking one down after the fact."""

    queryset = GuestbookEntry.objects.all()
    serializer_class = GuestbookSerializer


class Wishes(ListCreateAPIView):
    """`/api/wishes/` — the wishing wall, and adding to it (screen W8)."""

    serializer_class = WishSerializer
    permission_classes = (AllowAny,)
    pagination_class = None

    def get_queryset(self):
        return Wish.approved()


class WishDetail(RetrieveUpdateDestroyAPIView):
    queryset = Wish.objects.all()
    serializer_class = WishSerializer


class Questions(ListCreateAPIView):
    """
    `/api/predictions/questions/` — what screen W7 asks.

    Public to read, because the questions are the screen. An admin writes
    them; a guest who is not signed in sees only the active ones.
    """

    serializer_class = QuestionSerializer
    permission_classes = (ReadPublicWriteAdmin,)
    pagination_class = None

    def get_queryset(self):
        questions = PredictionQuestion.objects.all()
        if not self.request.user.is_authenticated:
            questions = questions.filter(active=True)
        return questions


class QuestionDetail(RetrieveUpdateDestroyAPIView):
    queryset = PredictionQuestion.objects.all()
    serializer_class = QuestionSerializer


class Predictions(APIView):
    """
    `/api/predictions/` — the approved answers, and "Seal my predictions".

    A GET answers with the approved answers grouped by question, which is how
    the wall would show them. A POST takes every answer at once.
    """

    permission_classes = (AllowAny,)

    def get(self, request):
        rows = (
            Prediction.objects.filter(status=Status.APPROVED)
            .select_related("question")
            .order_by("question__position", "created_at")
        )
        return Response(PredictionSerializer(rows, many=True).data)

    def post(self, request):
        serializer = SealSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        saved = serializer.save()
        return Response(
            {"sealed": len(saved), "predictions": PredictionSerializer(saved, many=True).data},
            status=201,
        )
