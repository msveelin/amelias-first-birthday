"""
Berry Match models (SRS delivery step 7).

Two tables, and neither of them holds a board. The rules run in the browser —
a match-3 board is thirty swaps a minute and a round trip per swap would make
the game unplayable on party wifi — so what the server keeps is the things the
owner sets before the party (the levels) and the things worth keeping after it
(the scores).
"""
from django.db import models

from apps.guests.models import name_key

#: The tray in the design is six columns by seven rows. It is not a per-level
#: setting because it is not a difficulty knob: it is the shape of the thing on
#: screen, and a board of another shape would need the screen redrawn.
COLS = 6
ROWS = 7

#: The six pieces in the design's palette. A level may use fewer — four kinds
#: on a 6x7 board is markedly easier — but never more than there are drawn.
MAX_KINDS = 6
MIN_KINDS = 3

#: Ten points a piece, multiplied by the chain it fell in. A level that asked
#: for more than this many points could not be finished inside its moves even
#: by a player clearing the whole board every time, so a score above it is not
#: a score.
POINTS_PER_PIECE = 10


class BerryMatchLevel(models.Model):
    """
    One level: how many points to reach, in how many moves.

    Seeded with five, and meant to be edited rather than added to by hand —
    the games config screen (AD4) will own this once it exists.
    """

    number = models.PositiveSmallIntegerField(unique=True)
    goal = models.PositiveIntegerField(help_text="Points needed to finish the level.")
    moves = models.PositiveSmallIntegerField(help_text="Swaps allowed.")
    kinds = models.PositiveSmallIntegerField(
        default=MAX_KINDS,
        help_text=f"How many of the {MAX_KINDS} berry kinds appear ({MIN_KINDS}-{MAX_KINDS}).",
    )

    class Meta:
        ordering = ("number",)

    def __str__(self) -> str:
        return f"Level {self.number:02d} — {self.goal} in {self.moves}"

    @property
    def most_points_possible(self) -> int:
        """
        The ceiling a run of this level cannot pass.

        Every move clears at most the whole board, and the chain multiplier
        cannot exceed the number of rows (each cascade has to drop pieces into
        the gap the last one left). It is a generous bound rather than a tight
        one, which is the point: it is here to throw out a score of two
        million, not to referee a good run.
        """
        board = COLS * ROWS
        return self.moves * board * POINTS_PER_PIECE * ROWS


class BerryMatchScore(models.Model):
    """
    A finished run.

    The name is the player's own, typed on their phone, and is folded the same
    way guest names are (FR-W6) so one person's runs sit together whatever they
    capitalised. There is no sign-in and no proof: this is a solo game on a
    guest's phone at a first birthday, and the honest description of the board
    is "what people said they scored".
    """

    player_name = models.CharField(max_length=80)
    player_key = models.CharField(max_length=80, editable=False, db_index=True)
    level = models.ForeignKey(
        BerryMatchLevel, on_delete=models.CASCADE, related_name="scores"
    )
    score = models.PositiveIntegerField()
    moves_used = models.PositiveSmallIntegerField()
    reached_goal = models.BooleanField()
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-score", "moves_used", "recorded_at")

    def __str__(self) -> str:
        return f"{self.player_name} — {self.score}"

    def save(self, *args, **kwargs):
        self.player_name = " ".join((self.player_name or "").split())
        self.player_key = name_key(self.player_name)
        super().save(*args, **kwargs)

    @classmethod
    def best(cls, level: BerryMatchLevel | None = None, limit: int = 10) -> list["BerryMatchScore"]:
        """
        The top runs, one row per player.

        A player's best run is the one that counts, for the same reason the
        Nappy Dash board shows a changer's fastest time: a second go that went
        badly should not push a good one off the board.
        """
        rows = cls.objects.select_related("level")
        if level is not None:
            rows = rows.filter(level=level)

        best: dict[str, BerryMatchScore] = {}
        for row in rows:
            best.setdefault(row.player_key, row)
        return sorted(
            best.values(), key=lambda s: (-s.score, s.moves_used, s.recorded_at)
        )[:limit]
