"""Guess That Song serializers."""
from django.utils import timezone
from rest_framework import serializers

from ..models import Team
from .models import Song, SongGuess, youtube_id_from


class SongSerializer(serializers.ModelSerializer):
    """
    One clip.

    `youtube_id` accepts whatever the owner pasted — a watch URL, a share link
    or the bare id — because asking a person to pick eleven characters out of a
    URL by hand is asking for one broken row in the playlist.
    """

    #: Wide enough for a pasted URL. What gets stored is the eleven-character
    #: id `validate` pulls out of it, so the model's own length is not the
    #: limit on what a person may paste.
    youtube_id = serializers.CharField(max_length=2048)

    class Meta:
        model = Song
        fields = (
            "id",
            "youtube_id",
            "title",
            "artist",
            "start_seconds",
            "clip_seconds",
            "position",
            "embeddable",
            "embed_checked_at",
        )
        read_only_fields = ("id", "embed_checked_at")

    def validate(self, attrs):
        if "youtube_id" in attrs:
            found = youtube_id_from(attrs["youtube_id"])
            if found is None:
                raise serializers.ValidationError(
                    {
                        "youtube_id": ["That is not a YouTube link or video id."],
                        "code": "not_a_youtube_link",
                    }
                )
            clash = Song.objects.filter(youtube_id=found)
            if self.instance:
                clash = clash.exclude(pk=self.instance.pk)
            if clash.exists():
                raise serializers.ValidationError(
                    {
                        "youtube_id": ["That song is already in the playlist."],
                        "code": "duplicate_song",
                    }
                )
            attrs["youtube_id"] = found

        title = " ".join((attrs.get("title") or "").split())
        if "title" in attrs and not title:
            raise serializers.ValidationError(
                {"title": ["A song needs a title to mark a guess against."], "code": "title_missing"}
            )

        if attrs.get("clip_seconds") == 0:
            raise serializers.ValidationError(
                {"clip_seconds": ["A clip of no seconds plays nothing."], "code": "clip_empty"}
            )
        return attrs


class GuessSerializer(serializers.ModelSerializer):
    """A team's guess, and the host's verdict."""

    team_name = serializers.CharField(source="team.name", read_only=True)
    parts = serializers.ListField(child=serializers.CharField(), read_only=True)

    class Meta:
        model = SongGuess
        fields = (
            "id",
            "song",
            "team",
            "team_name",
            "guessed_title",
            "guessed_artist",
            "parts",
            "outcome",
            "points",
            "submitted_at",
        )
        # A phone sends a guess; only the host's judgement sets the outcome,
        # and only through its own endpoint.
        read_only_fields = ("id", "outcome", "points", "submitted_at")
        # No unique-together check: a team sending a second guess is changing
        # its mind, and the view updates the row it already has. Left to DRF
        # this would be refused as a duplicate before the view ever saw it.
        validators = []

    def validate(self, attrs):
        title = " ".join((attrs.get("guessed_title") or "").split())
        artist = " ".join((attrs.get("guessed_artist") or "").split())
        if not title and not artist:
            raise serializers.ValidationError(
                {
                    "guessed_title": ["Fill in the title or the artist before sending."],
                    "code": "guess_empty",
                }
            )
        attrs["guessed_title"] = title
        attrs["guessed_artist"] = artist
        return attrs


class JudgementSerializer(serializers.Serializer):
    """What the host decided about one guess."""

    outcome = serializers.ChoiceField(
        choices=[SongGuess.Outcome.CORRECT, SongGuess.Outcome.WRONG, SongGuess.Outcome.PENDING]
    )

    def apply(self, guess: SongGuess, by=None) -> SongGuess:
        outcome = self.validated_data["outcome"]
        guess.outcome = outcome
        # The points come from what the team attempted, never from the request.
        guess.points = guess.award() if outcome == SongGuess.Outcome.CORRECT else 0
        guess.judged_at = timezone.now() if outcome != SongGuess.Outcome.PENDING else None
        guess.judged_by = by if by and by.is_authenticated else None
        guess.save()
        return guess


def scoreboard_payload() -> dict:
    """The scoreboard every screen in the session reads."""
    return {"teams": Team.scoreboard()}
