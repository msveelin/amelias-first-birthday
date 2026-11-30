"""Nappy Dash serializers."""
from rest_framework import serializers

from .models import LONGEST_SENSIBLE_MS, NappyAttempt


class NappyAttemptSerializer(serializers.ModelSerializer):
    """
    One attempt.

    The time is milliseconds, not a formatted string: the host screen and the
    TV both show `MM:SS.hh`, and two places formatting the same number is one
    place too many.

    Every refusal is raised from `validate()` so the payload stays flat and
    carries a top-level `code`, which is the shape the dashboard translates
    (NFR-15). A field validator would nest the code under the field name, and
    DRF's own messages are untranslatable English.
    """

    #: Whitespace is not trimmed for us, so a name of only spaces reaches our
    #: own check instead of DRF's "This field may not be blank."
    changer_name = serializers.CharField(max_length=80, trim_whitespace=False, allow_blank=True)

    class Meta:
        model = NappyAttempt
        fields = ("id", "changer_name", "elapsed_ms", "recorded_at")
        read_only_fields = ("id", "recorded_at")

    def validate(self, attrs):
        name = " ".join((attrs.get("changer_name") or "").split())
        if not name:
            raise serializers.ValidationError(
                {
                    "changer_name": ["Type who is changing before you record the time."],
                    "code": "name_missing",
                }
            )
        attrs["changer_name"] = name

        if "elapsed_ms" in attrs:
            elapsed = attrs["elapsed_ms"]
            if elapsed <= 0:
                # Stop before GO, or a reset mid-run: there is nothing to record.
                raise serializers.ValidationError(
                    {"elapsed_ms": ["The stopwatch never ran."], "code": "no_time"}
                )
            if elapsed > LONGEST_SENSIBLE_MS:
                raise serializers.ValidationError(
                    {
                        "elapsed_ms": [
                            "That stopwatch was left running. Record it by hand instead."
                        ],
                        "code": "time_too_long",
                    }
                )
        return attrs


class LeaderboardRowSerializer(serializers.Serializer):
    """A board row. Ranked on the server so the host and the TV cannot disagree."""

    rank = serializers.IntegerField()
    attempt_id = serializers.IntegerField()
    changer_name = serializers.CharField()
    elapsed_ms = serializers.IntegerField()
    recorded_at = serializers.DateTimeField()


def leaderboard_payload() -> dict:
    """The board as both screens read it: ranked rows, plus the fastest changer."""
    rows = [
        {
            "rank": position,
            "attempt_id": attempt.pk,
            "changer_name": attempt.changer_name,
            "elapsed_ms": attempt.elapsed_ms,
            "recorded_at": attempt.recorded_at,
        }
        for position, attempt in enumerate(NappyAttempt.leaderboard(), start=1)
    ]
    return {
        "board": LeaderboardRowSerializer(rows, many=True).data,
        "fastest": LeaderboardRowSerializer(rows[0]).data if rows else None,
    }
