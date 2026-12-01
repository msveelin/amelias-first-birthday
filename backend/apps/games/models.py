"""
Game models.

Teams are here because more than one game uses them: Charades keeps score by
team (FR-H3), so does Guess That Song (FR-H4), and so will the photo hunt
(FR-H5). Everything particular to one game lives in that game's sub-package
(SRS 3.2); those models are imported at the bottom so Django's app registry
finds them, and their migrations live in `apps/games/migrations/`.
"""
from django.db import models
from django.db.models import Sum


def points_by_team() -> dict[int, int]:
    """
    Every team's total across every game that scores by team.

    One query per game, added up in Python, rather than one query annotating
    two reverse relations at once. That would be shorter and wrong: joining a
    team to both its charades rounds and its song guesses multiplies the rows
    together, and each game's points would be counted once for every row the
    other game has. A team with 3 charades rounds and 4 song guesses would
    report twelve times its score.
    """
    from .charades.models import CharadesRound
    from .guess_that_song.models import SongGuess

    totals: dict[int, int] = {}
    for model in (CharadesRound, SongGuess):
        for row in model.objects.values("team").annotate(total=Sum("points")):
            totals[row["team"]] = totals.get(row["team"], 0) + (row["total"] or 0)
    return totals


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
        totals = points_by_team()
        return [
            {
                "id": team.pk,
                "name": team.name,
                "position": team.position,
                "score": totals.get(team.pk, 0),
            }
            for team in cls.objects.all()
        ]


from .berry_match.models import BerryMatchLevel, BerryMatchScore  # noqa: E402,F401
from .charades.models import CharadesPrompt, CharadesRound  # noqa: E402,F401
from .dino_run.models import DinoRunScore  # noqa: E402,F401
from .guess_that_song.models import Song, SongGuess  # noqa: E402,F401
from .nappy_dash.models import NappyAttempt  # noqa: E402,F401

__all__ = [
    "Team",
    "BerryMatchLevel",
    "BerryMatchScore",
    "DinoRunScore",
    "CharadesPrompt",
    "CharadesRound",
    "Song",
    "SongGuess",
    "NappyAttempt",
]
