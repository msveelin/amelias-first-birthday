"""Charades serializers."""
from rest_framework import serializers

from ..models import Team
from .models import CharadesPrompt, CharadesRound


class PromptSerializer(serializers.ModelSerializer):
    """
    A prompt, in both languages.

    Both texts travel together and each screen renders its own, the way
    schedule lines do: the performer's phone and the host's "Peek" may well be
    set to different languages, and neither should be shown a translation
    somebody else chose.
    """

    class Meta:
        model = CharadesPrompt
        fields = ("id", "text_en", "text_sw", "category", "difficulty")


class RoundSerializer(serializers.ModelSerializer):
    """One finished performance."""

    team_name = serializers.CharField(source="team.name", read_only=True)

    class Meta:
        model = CharadesRound
        fields = (
            "id",
            "team",
            "team_name",
            "prompt",
            "performer_name",
            "outcome",
            "points",
            "seconds",
            "started_at",
        )
        read_only_fields = ("id", "points", "started_at")

    def validate(self, attrs):
        if "outcome" in attrs and attrs["outcome"] not in CharadesRound.Outcome.values:
            raise serializers.ValidationError(
                {"outcome": ["That is not an outcome."], "code": "unknown_outcome"}
            )
        performer = " ".join((attrs.get("performer_name") or "").split())
        attrs["performer_name"] = performer
        return attrs

    def create(self, validated_data):
        # The points come from the outcome, never from the request. A host
        # screen cannot award itself a different number.
        outcome = validated_data["outcome"]
        validated_data["points"] = CharadesRound.POINTS[CharadesRound.Outcome(outcome)]
        return super().create(validated_data)


def scoreboard_payload() -> dict:
    """The scoreboard as the host screen, the TV and the performer's phone read it."""
    return {"teams": Team.scoreboard()}
