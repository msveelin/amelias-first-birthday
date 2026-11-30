"""
Nappy Dash: one timed attempt at changing the doll's nappy (FR-H2).

The host's stopwatch is the clock — it runs on the laptop driving the TV and
measures with `performance.now()` deltas (NFR-5). What reaches the server is
the finished number of milliseconds, so a slow request can never lengthen
somebody's time.

Every attempt is kept, but the leaderboard shows each changer's best one.
The design prototype replaced a name's previous row with the newest attempt;
at a real party somebody who fumbles a second go would then lose a good first
run, and "Fastest changers" would be showing something that is not the
fastest. Keeping the history also leaves the admin's later scores screen
something to read.
"""
from django.conf import settings
from django.db import models

from apps.guests.models import name_key

# A nappy change is seconds, not hours. A number past this is a stopwatch
# somebody left running, and letting it onto the board buries the real times.
LONGEST_SENSIBLE_MS = 30 * 60 * 1000


class NappyAttempt(models.Model):
    """One recorded run at the changing mat."""

    #: As the host typed it: a guest, a nickname or a team.
    changer_name = models.CharField(max_length=80)
    #: Folded for identity, the same way a guest's name is (FR-W6), so
    #: "baba joh" and "Baba  Joh" are one person on the board.
    changer_key = models.CharField(max_length=80, editable=False, db_index=True)
    elapsed_ms = models.PositiveIntegerField(
        help_text="Measured on the host device, between GO and Stop."
    )
    recorded_at = models.DateTimeField(auto_now_add=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="nappy_attempts",
        help_text="The admin who was hosting. Kept for the scores screen, not shown to guests.",
    )

    class Meta:
        ordering = ("elapsed_ms", "recorded_at")
        verbose_name = "nappy dash attempt"

    def __str__(self) -> str:
        return f"{self.changer_name} — {self.elapsed_ms} ms"

    def save(self, *args, **kwargs):
        self.changer_name = " ".join((self.changer_name or "").split())
        self.changer_key = name_key(self.changer_name)
        super().save(*args, **kwargs)

    @classmethod
    def leaderboard(cls) -> list["NappyAttempt"]:
        """
        Each changer's best attempt, fastest first.

        Done in Python deliberately: a party's whole board is a few dozen rows,
        and `DISTINCT ON` does not exist in MySQL, so the alternative is a
        window-function subquery that is harder to read than this loop.
        """
        best: dict[str, NappyAttempt] = {}
        for attempt in cls.objects.order_by("elapsed_ms", "recorded_at"):
            best.setdefault(attempt.changer_key, attempt)
        return sorted(best.values(), key=lambda a: (a.elapsed_ms, a.recorded_at))
