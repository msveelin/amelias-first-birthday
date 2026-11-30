"""
Game models.

Teams are here because more than one game uses them: Charades keeps score by
team (FR-H3) and the photo hunt does too (FR-H5). Everything particular to one
game lives in that game's sub-package (SRS 3.2); those models are imported at
the bottom so Django's app registry finds them, and their migrations live in
`apps/games/migrations/`.
"""
from django.db import models
from django.db.models import Sum


class Team(models.Model):
    """
    A party team.

    The score is not stored. It is the sum of what the team has actually been
    awarded, so a round deleted or corrected cannot leave a counter behind
    saying otherwise.
    """

    name = models.CharField(max_length=60, unique=True)
    position = models.PositiveSmallIntegerField(
        default=0, help_text="The order teams take their turns in."
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("position", "pk")

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        self.name = " ".join((self.name or "").split())
        super().save(*args, **kwargs)

    @classmethod
    def scoreboard(cls) -> list[dict]:
        """Every team with its score, in turn order."""
        teams = cls.objects.annotate(score=Sum("charades_rounds__points"))
        return [
            {"id": team.pk, "name": team.name, "position": team.position, "score": team.score or 0}
            for team in teams
        ]


from .charades.models import CharadesPrompt, CharadesRound  # noqa: E402,F401
from .nappy_dash.models import NappyAttempt  # noqa: E402,F401

__all__ = ["Team", "CharadesPrompt", "CharadesRound", "NappyAttempt"]
