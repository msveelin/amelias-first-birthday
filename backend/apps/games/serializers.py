"""Serializers for the pieces more than one game uses."""
from rest_framework import serializers

from .models import Team


class TeamSerializer(serializers.ModelSerializer):
    """
    A team, with the score it has actually been awarded.

    `score` is read-only on purpose: it is the sum of the team's rounds, and a
    writable copy would be a second answer to the same question.

    The name carries no validators of its own, so a clash is caught below and
    answered with a code the dashboard can translate (NFR-15). Left to the
    model's `unique=True`, DRF would say "team with this name already exists"
    in English and offer nothing a client could act on.
    """

    score = serializers.IntegerField(read_only=True)
    name = serializers.CharField(
        max_length=60, trim_whitespace=False, allow_blank=True, validators=[]
    )

    class Meta:
        model = Team
        fields = ("id", "name", "position", "score")

    def validate(self, attrs):
        if "name" not in attrs:
            return attrs  # a partial update of the turn order and nothing else

        name = " ".join((attrs["name"] or "").split())
        if not name:
            raise serializers.ValidationError(
                {"name": ["A team needs a name."], "code": "name_missing"}
            )

        clash = Team.objects.filter(name__iexact=name)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError(
                {
                    "name": ["There is already a team with that name."],
                    "code": "duplicate_team",
                }
            )

        attrs["name"] = name
        return attrs
