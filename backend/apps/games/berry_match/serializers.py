"""
Berry Match serializers.

Every refusal is raised from `validate()`, so the payload stays flat and
carries a top-level `code` the phone translates (NFR-15). DRF's own field
validators would nest the code under a field name and answer in English.
"""
from rest_framework import serializers

from .models import MAX_KINDS, MIN_KINDS, BerryMatchLevel, BerryMatchScore


class LevelSerializer(serializers.ModelSerializer):
    """
    A level, as the phone reads it.

    `kinds` is clamped on the way in rather than refused: a level of two kinds
    would be a board that matches itself, and a level of ten would ask for
    berries that have not been drawn.
    """

    class Meta:
        model = BerryMatchLevel
        fields = ("id", "number", "goal", "moves", "kinds")

    def validate(self, attrs):
        if "goal" in attrs and attrs["goal"] < 1:
            raise serializers.ValidationError(
                {"goal": ["A level has to ask for some points."], "code": "goal_empty"}
            )
        if "moves" in attrs and attrs["moves"] < 1:
            raise serializers.ValidationError(
                {"moves": ["A level has to allow at least one move."], "code": "no_moves"}
            )
        if "kinds" in attrs and not MIN_KINDS <= attrs["kinds"] <= MAX_KINDS:
            raise serializers.ValidationError(
                {
                    "kinds": [f"Between {MIN_KINDS} and {MAX_KINDS} berry kinds."],
                    "code": "kinds_out_of_range",
                }
            )
        return attrs


class ScoreSerializer(serializers.ModelSerializer):
    """
    A finished run, sent from the player's own phone.

    There is no sign-in behind this, so there is no proof either: the checks
    below throw out what cannot have happened rather than verifying what did.
    A run claiming more points than the level can yield, or more moves than it
    allows, is refused; a merely lucky-looking score is accepted, because at a
    first birthday the alternative is replaying every board on the server.
    """

    #: Not trimmed for us, so a name of only spaces reaches our own check
    #: instead of DRF's untranslatable "This field may not be blank."
    player_name = serializers.CharField(max_length=80, trim_whitespace=False, allow_blank=True)
    level_number = serializers.IntegerField(source="level.number", read_only=True)

    class Meta:
        model = BerryMatchScore
        fields = (
            "id",
            "player_name",
            "level",
            "level_number",
            "score",
            "moves_used",
            "reached_goal",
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

        level: BerryMatchLevel | None = attrs.get("level")
        if level is not None:
            if attrs.get("moves_used", 0) > level.moves:
                raise serializers.ValidationError(
                    {
                        "moves_used": ["That is more moves than the level allows."],
                        "code": "too_many_moves",
                    }
                )
            if attrs.get("score", 0) > level.most_points_possible:
                raise serializers.ValidationError(
                    {"score": ["That score is not possible."], "code": "score_impossible"}
                )
            if attrs.get("reached_goal") and attrs.get("score", 0) < level.goal:
                raise serializers.ValidationError(
                    {
                        "reached_goal": ["The goal was not reached with that score."],
                        "code": "goal_not_reached",
                    }
                )
        return attrs


class BoardRowSerializer(serializers.Serializer):
    """A row of the best-runs board, ranked here so no two screens disagree."""

    rank = serializers.IntegerField()
    score_id = serializers.IntegerField()
    player_name = serializers.CharField()
    score = serializers.IntegerField()
    moves_used = serializers.IntegerField()
    level_number = serializers.IntegerField()
    reached_goal = serializers.BooleanField()


def board_payload(level: BerryMatchLevel | None = None) -> dict:
    """The best runs, one per player, highest first."""
    rows = [
        {
            "rank": position,
            "score_id": row.pk,
            "player_name": row.player_name,
            "score": row.score,
            "moves_used": row.moves_used,
            "level_number": row.level.number,
            "reached_goal": row.reached_goal,
        }
        for position, row in enumerate(BerryMatchScore.best(level=level), start=1)
    ]
    return {"board": BoardRowSerializer(rows, many=True).data}
