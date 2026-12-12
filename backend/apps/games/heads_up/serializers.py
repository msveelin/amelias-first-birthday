"""
Berry Heads Up serializers.

Refusals carry a flat top-level `code`, as in the other games, so the phone
can answer in the language on screen (NFR-15).
"""
from rest_framework import serializers

from .models import (
    ROUND_SECONDS,
    Category,
    Difficulty,
    HeadsUpScore,
    HeadsUpWord,
    score_for,
)


class WordSerializer(serializers.ModelSerializer):
    """A word, for the phone's deck and for the admin's editor."""

    class Meta:
        model = HeadsUpWord
        fields = ("id", "text_en", "text_sw", "category", "difficulty")

    def validate_text_en(self, value: str) -> str:
        text = " ".join((value or "").split())
        if not text:
            raise serializers.ValidationError("A word needs its English text.")
        clash = HeadsUpWord.objects.filter(text_en__iexact=text)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("That word is already in the bank.")
        return text


class ScoreSerializer(serializers.ModelSerializer):
    """
    A finished round, sent from the phone that played it.

    As with the other two arcade games, the server cannot know whether anybody
    tilted anything. What it can check is whether the round's own numbers can
    all be true at once: a score that is not the two counts put together, more
    answers than a round of that length could hold, or a round length nobody
    was offered.
    """

    player_name = serializers.CharField(max_length=80, trim_whitespace=False, allow_blank=True)
    #: Plain text rather than the model's choice fields, for the same reason
    #: the name is: a `ChoiceField` refuses before `validate()` runs and
    #: answers "is not a valid choice" in English, with no code a phone could
    #: translate. The values are checked below instead.
    category = serializers.CharField(max_length=20)
    difficulty = serializers.CharField(max_length=10)

    class Meta:
        model = HeadsUpScore
        fields = (
            "id",
            "player_name",
            "category",
            "difficulty",
            "seconds",
            "correct",
            "passed",
            "score",
            "recorded_at",
        )
        read_only_fields = ("id", "recorded_at")

    #: The fastest anybody gets through a word, in seconds.
    #:
    #: Not a measurement of a person — a measurement of the hardware. The tilt
    #: has to leave the firing band and come back before it counts again, and
    #: a human arm cannot do that round trip much under a second. It is here
    #: to catch a round of two hundred, not to judge a quick player.
    FASTEST_ANSWER = 1.0

    def validate(self, attrs):
        name = " ".join((attrs.get("player_name") or "").split())
        if not name:
            raise serializers.ValidationError(
                {"player_name": ["Type your name to save the round."], "code": "name_missing"}
            )
        attrs["player_name"] = name

        if attrs.get("category") not in Category.values:
            raise serializers.ValidationError(
                {"category": ["Unknown category."], "code": "unknown_category"}
            )
        if attrs.get("difficulty") not in Difficulty.values:
            raise serializers.ValidationError(
                {"difficulty": ["Unknown difficulty."], "code": "unknown_difficulty"}
            )

        seconds = attrs.get("seconds", 0)
        if seconds not in ROUND_SECONDS:
            raise serializers.ValidationError(
                {"seconds": ["That is not one of the round lengths."], "code": "unknown_length"}
            )

        correct = attrs.get("correct", 0)
        passed = attrs.get("passed", 0)
        expected = score_for(correct, passed)
        if attrs.get("score") != expected:
            raise serializers.ValidationError(
                {
                    "score": [f"That score does not add up; it should be {expected}."],
                    "code": "score_mismatch",
                }
            )

        if (correct + passed) * self.FASTEST_ANSWER > seconds:
            raise serializers.ValidationError(
                {
                    "correct": ["That is more answers than the round had room for."],
                    "code": "too_many_answers",
                }
            )
        return attrs


class BoardRowSerializer(serializers.Serializer):
    """A row of the board, ranked here so no two screens disagree."""

    rank = serializers.IntegerField()
    score_id = serializers.IntegerField()
    player_name = serializers.CharField()
    score = serializers.IntegerField()
    correct = serializers.IntegerField()
    passed = serializers.IntegerField()
    category = serializers.CharField()
    difficulty = serializers.CharField()


def board_payload() -> dict:
    """The leaderboard behind the results screen's second button."""
    rows = [
        {
            "rank": position,
            "score_id": row.pk,
            "player_name": row.player_name,
            "score": row.score,
            "correct": row.correct,
            "passed": row.passed,
            "category": row.category,
            "difficulty": row.difficulty,
        }
        for position, row in enumerate(HeadsUpScore.best(), start=1)
    ]
    return {"board": BoardRowSerializer(rows, many=True).data}
