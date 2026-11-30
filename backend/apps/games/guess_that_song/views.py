"""
Guess That Song endpoints (FR-H4).

**The playlist is admin only.** It holds the answers: a public list of titles
and artists would hand every phone in the garden the thing the game is asking
them to work out. Only the scoreboard is public.

A guess, on the other hand, is sent from a guest's own phone with no sign-in,
so creating one is public while reading the list is the host's. The host judges
each guess by eye against their own screen.
"""
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.events.views import ReadPublicWriteAdmin

from .models import Song, SongGuess
from .serializers import (
    GuessSerializer,
    JudgementSerializer,
    SongSerializer,
    scoreboard_payload,
)


class WritePublicReadAdmin(IsAuthenticated):
    """A team's phone may send a guess without signing in; the list is the host's."""

    def has_permission(self, request, view) -> bool:
        if request.method in ("POST", "OPTIONS"):
            return True
        return super().has_permission(request, view)


class Songs(ListCreateAPIView):
    """`/api/games/songs/` — the playlist. Admin only: these are the answers."""

    serializer_class = SongSerializer
    queryset = Song.objects.all()
    pagination_class = None  # fifteen songs, says the SRS


class SongDetail(RetrieveUpdateDestroyAPIView):
    queryset = Song.objects.all()
    serializer_class = SongSerializer


class EmbedCheck(APIView):
    """
    `/api/games/songs/<id>/embed-check/` — record whether a clip will play.

    Only a browser can answer this: whether YouTube will allow a video in an
    embedded player is something the player itself reports, and no amount of
    asking from the server will find out. So the host screen runs the check and
    posts the verdict here, which is what makes the playlist able to say
    "Embedding blocked" before the party rather than during it.
    """

    def post(self, request, pk: int):
        verdict = request.data.get("embeddable")
        if verdict not in (Song.Embeddable.OK, Song.Embeddable.BLOCKED):
            raise ValidationError(
                {"embeddable": ["Unknown verdict."], "code": ["unknown_verdict"]}
            )

        song = Song.objects.filter(pk=pk).first()
        if song is None:
            raise ValidationError({"song": ["No such song."], "code": ["unknown_song"]})

        song.embeddable = verdict
        song.embed_checked_at = timezone.now()
        song.save(update_fields=("embeddable", "embed_checked_at"))
        return Response(SongSerializer(song).data)


class Guesses(ListCreateAPIView):
    """
    `/api/games/songs/guesses/` — what the teams sent in.

    A team sending a second guess replaces its first rather than adding to it,
    which keeps the host's list to one line per team however many times a phone
    gets prodded, and lets a team change its mind while the clip is still
    playing.
    """

    serializer_class = GuessSerializer
    permission_classes = (WritePublicReadAdmin,)
    pagination_class = None

    def get_queryset(self):
        guesses = SongGuess.objects.select_related("team", "song")
        song = self.request.query_params.get("song")
        return guesses.filter(song_id=song) if song else guesses

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        song = serializer.validated_data["song"]
        team = serializer.validated_data["team"]

        existing = SongGuess.objects.filter(song=song, team=team).first()
        if existing is not None:
            # Changing their mind, not guessing twice. A re-sent guess goes
            # back to unmarked, because the host was judging the old words.
            existing.guessed_title = serializer.validated_data["guessed_title"]
            existing.guessed_artist = serializer.validated_data["guessed_artist"]
            existing.outcome = SongGuess.Outcome.PENDING
            existing.points = 0
            existing.judged_at = None
            existing.judged_by = None
            existing.save()
            return Response(GuessSerializer(existing).data, status=200)

        guess = serializer.save()
        return Response(GuessSerializer(guess).data, status=201)


class Judge(APIView):
    """
    `/api/games/songs/guesses/<id>/judge/` — the host's tick or cross.

    Answers with the recomputed scoreboard, so the host screen, the TV and the
    phones cannot end up showing different totals.
    """

    def post(self, request, pk: int):
        guess = SongGuess.objects.filter(pk=pk).select_related("team").first()
        if guess is None:
            raise ValidationError({"guess": ["No such guess."], "code": ["unknown_guess"]})

        judgement = JudgementSerializer(data=request.data)
        judgement.is_valid(raise_exception=True)
        judgement.apply(guess, by=request.user)

        return Response({"guess": GuessSerializer(guess).data, **scoreboard_payload()})


class Scoreboard(APIView):
    """
    `/api/games/scoreboard/` — every team's total across every game.

    Public: the TV shows it across the room, and the scores are names and
    numbers. Shared rather than per-game, because a team's score is one number
    and two endpoints answering it would eventually disagree.
    """

    permission_classes = (ReadPublicWriteAdmin,)

    def get(self, request):
        return Response(scoreboard_payload())


class Rounds(APIView):
    """
    `/api/games/songs/rounds/` — the round history the host screen lists.

    One line per song that has been played, with who scored on it. Admin only:
    it names the songs.
    """

    def get(self, request):
        played = (
            SongGuess.objects.filter(outcome=SongGuess.Outcome.CORRECT)
            .select_related("team", "song")
            .order_by("song__position", "submitted_at")
        )
        scored: dict[int, list[dict]] = {}
        for guess in played:
            scored.setdefault(guess.song_id, []).append(
                {"team_name": guess.team.name, "parts": guess.parts, "points": guess.points}
            )

        # A song nobody guessed and a song nobody has heard yet look identical
        # from the winners alone, and the history has to be able to say
        # "nobody" without claiming a song was played.
        attempted = set(SongGuess.objects.values_list("song_id", flat=True))

        rounds = []
        for index, song in enumerate(Song.objects.all(), start=1):
            rounds.append(
                {
                    "round": index,
                    "song": song.pk,
                    "title": song.title,
                    "played": song.pk in attempted,
                    "winners": scored.get(song.pk, []),
                }
            )
        return Response(rounds)
