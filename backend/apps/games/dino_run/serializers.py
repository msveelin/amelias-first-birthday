"""
Berry Dino Run serializers.

Every refusal is raised from `validate()` with a top-level `code` the phone
translates (NFR-15), as in the other games: DRF's own field validators would
nest the code under a field name and answer in English.

The checks are consistency checks, not proof. A run arrives as six numbers from
a canvas on somebody's phone, and the server has no way to know whether the
player jumped. What it can know is whether the six numbers can all be true at
once — and that catches the things actually worth catching: a score typed into
the request by hand, a stopwatch that ran while the tab was asleep, a decimal
point in the wrong place.
"""
from rest_framework import serializers

from .models import (
    METRES_PER_BERRY,
    DinoRunScore,
    points_for,
)


class ScoreSerializer(serializers.ModelSerializer):
    """A finished run, sent from the player's own phone."""

    #: Not trimmed for us, so a name of only spaces reaches our own check
    #: instead of DRF's untranslatable "This field may not be blank."
    player_name = serializers.CharField(max_length=80, trim_whitespace=False, allow_blank=True)

    class Meta:
        model = DinoRunScore
        fields = (
            "id",
            "player_name",
            "score",
            "distance",
            "strawberries",
            "golden",
            "ran_for_ms",
            "ended_by",
            "recorded_at",
        )
        read_only_fields = ("id", "recorded_at")

    def validate(self, attrs):
        name = " ".join((attrs.get("player_name") or "").split())
        if not name:
            raise serializers.ValidationError(
                {"player_name": ["Type your name to save the score."], "code": "name_missing"}
            )
        attrs["player_name"] = name

        distance = attrs.get("distance", 0)
        strawberries = attrs.get("strawberries", 0)
        golden = attrs.get("golden", 0)
        ran_for_ms = attrs.get("ran_for_ms", 0)

        if ran_for_ms < 1:
            raise serializers.ValidationError(
                {"ran_for_ms": ["A run has to have lasted."], "code": "no_run"}
            )

        # The score is the sum of its parts, and the engine and this server
        # work it out with the same numbers (`rules_payload`), so they must
        # agree exactly. There is no slack to allow here: a disagreement means
        # one of the two is wrong, and it is worth knowing which.
        expected = points_for(distance, strawberries, golden)
        if attrs.get("score") != expected:
            raise serializers.ValidationError(
                {
                    "score": [f"That score does not add up; it should be {expected}."],
                    "code": "score_mismatch",
                }
            )

        ceiling = DinoRunScore(ran_for_ms=ran_for_ms).furthest_possible
        if distance > ceiling:
            raise serializers.ValidationError(
                {
                    "distance": ["The garden cannot scroll that far that fast."],
                    "code": "distance_impossible",
                }
            )

        if (strawberries + golden) * METRES_PER_BERRY > distance:
            raise serializers.ValidationError(
                {
                    "strawberries": ["That is more berries than the garden held."],
                    "code": "too_many_berries",
                }
            )
        return attrs


class BoardRowSerializer(serializers.Serializer):
    """A row of the board, ranked here so no two screens disagree."""

    rank = serializers.IntegerField()
    score_id = serializers.IntegerField()
    player_name = serializers.CharField()
    score = serializers.IntegerField()
    distance = serializers.IntegerField()
    strawberries = serializers.IntegerField()
    golden = serializers.IntegerField()


def _row(position: int, score: DinoRunScore) -> dict:
    return {
        "rank": position,
        "score_id": score.pk,
        "player_name": score.player_name,
        "score": score.score,
        "distance": score.distance,
        "strawberries": score.strawberries,
        "golden": score.golden,
    }


def board_payload() -> dict:
    """
    The board, plus the one line the design's game-over sheet needs.

    `best_today` is sent separately rather than being read off the top of the
    board, because the board is all time and the line is the day's: on the
    party day they are the same run, and the week after they are not.
    """
    board = [_row(position, row) for position, row in enumerate(DinoRunScore.best(), start=1)]
    today = DinoRunScore.best_today()
    return {
        "board": BoardRowSerializer(board, many=True).data,
        "best_today": (
            {"player_name": today.player_name, "score": today.score} if today else None
        ),
    }
