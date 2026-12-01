"""
Berry Dino Run models (SRS delivery step 8).

One table, and no configuration beside it. Berry Match needed levels because a
match-3 is a set of puzzles somebody has to set; a runner is one endless garden
that gets faster, so there is nothing for the owner to fill in before the party
and nothing to pick on the way in. The design agrees: screen A3 has no level
anywhere on it.

The constants below are the **scoring rule**, and the browser needs them too —
the HUD counts the score up while the player is running. Rather than write the
same five numbers into the engine and hope the two copies stay equal, they are
served from here (`/api/games/dino-run/rules/`) and the engine is handed them.
One source, and a change to the rule cannot leave the server checking runs
against arithmetic the game no longer does.
"""
from datetime import datetime, time, timedelta

from django.db import models
from django.utils import timezone

from apps.guests.models import name_key


def today_in_party_time() -> tuple[datetime, datetime]:
    """
    Midnight to midnight where the party is, as two aware datetimes.

    This exists instead of a `recorded_at__date=...` filter, which looks like
    the obvious way to write it and **silently returns nothing on this
    database**. Django compiles a `__date` lookup on a timezone-aware column
    into `CONVERT_TZ(col, 'UTC', 'Africa/Nairobi')`, and MySQL and MariaDB
    answer that with NULL unless somebody has loaded the named-zone tables
    into the `mysql` schema (`mysql_tzinfo_to_sql`). Nothing warns you: the
    comparison is just never true, so "today's runs" comes back empty and
    looks like a day with no runs in it.

    Working the boundary out here needs no timezone support in the database at
    all — the query becomes a plain range over a column that is already an
    instant — and it is exact across a DST change, which this zone does not
    have but the next deployment's might.
    """
    start_of_day = timezone.make_aware(
        datetime.combine(timezone.localdate(), time.min)
    )
    return start_of_day, start_of_day + timedelta(days=1)

#: A metre of garden is worth a point, which is where the design's 1,284 comes
#: from: a run of a couple of minutes is a four-figure score, and the number on
#: the HUD climbs while you watch it.
POINTS_PER_METRE = 1

#: A strawberry is a short detour upwards; a golden one is rare and off the
#: usual jump arc, so it is worth going out of the way for.
POINTS_PER_STRAWBERRY = 10
POINTS_PER_GOLDEN = 50

#: How the garden scrolls, in metres a second. It starts at a walk a
#: three-year-old can follow and speeds up for as long as the run lasts.
START_SPEED = 7.0
SPEED_GAIN = 0.18
TOP_SPEED = 16.0

#: Nothing is ever placed closer together than this, so a run cannot have
#: collected more berries than it had garden to find them in. It is deliberately
#: half the real spacing: a bound, not a referee.
METRES_PER_BERRY = 6


def points_for(distance: int, strawberries: int, golden: int) -> int:
    """The score for a run. The only place this sum is written down."""
    return (
        distance * POINTS_PER_METRE
        + strawberries * POINTS_PER_STRAWBERRY
        + golden * POINTS_PER_GOLDEN
    )


def rules_payload() -> dict:
    """What the engine needs to score a run the same way this server does."""
    return {
        "points_per_metre": POINTS_PER_METRE,
        "points_per_strawberry": POINTS_PER_STRAWBERRY,
        "points_per_golden": POINTS_PER_GOLDEN,
        "start_speed": START_SPEED,
        "speed_gain": SPEED_GAIN,
        "top_speed": TOP_SPEED,
    }


class DinoRunScore(models.Model):
    """
    A finished run.

    Scored the same way Berry Match is, and unverifiable for the same reason:
    there is no sign-in on a guest's phone and the run happened in a canvas.
    What the server can do is refuse a run whose own numbers disagree — a score
    that is not the sum of the distance and the berries, or a distance further
    than the garden could have scrolled in the time — and it does. See
    `serializers.py` for each refusal.

    `ended_by` is here because the design's game-over sheet says *why*: "Oops, a
    mushroom!". A run that simply ended is less of a story than one that ended
    on a mushroom.
    """

    class Ending(models.TextChoices):
        BASKET = "basket", "Tripped over a basket"
        MUSHROOM = "mushroom", "Ran into a mushroom"

    player_name = models.CharField(max_length=80)
    player_key = models.CharField(max_length=80, editable=False, db_index=True)
    score = models.PositiveIntegerField()
    distance = models.PositiveIntegerField(help_text="Metres of garden run.")
    strawberries = models.PositiveSmallIntegerField(default=0)
    golden = models.PositiveSmallIntegerField(default=0)
    ran_for_ms = models.PositiveIntegerField(help_text="How long the run lasted.")
    ended_by = models.CharField(max_length=12, choices=Ending.choices)
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-score", "-distance", "recorded_at")

    def __str__(self) -> str:
        return f"{self.player_name} — {self.score}"

    def save(self, *args, **kwargs):
        self.player_name = " ".join((self.player_name or "").split())
        self.player_key = name_key(self.player_name)
        super().save(*args, **kwargs)

    @property
    def furthest_possible(self) -> float:
        """
        The most garden this run could have scrolled past.

        Flat out from the first step, which no real run manages — it starts at
        `START_SPEED` and takes a minute and a half to reach the top. A generous
        ceiling is the point: it throws out a run of forty thousand metres in
        ten seconds without having an opinion about a good one.
        """
        return TOP_SPEED * (self.ran_for_ms / 1000)

    @classmethod
    def best(cls, limit: int = 10, today_only: bool = False) -> list["DinoRunScore"]:
        """
        The top runs, one row per player.

        A player's best run is the one that counts, as on the Berry Match board
        and the Nappy Dash one: a second go that went badly should not push a
        good one off.
        """
        rows = cls.objects.all()
        if today_only:
            # Today where the party is, not wherever the server thinks it is —
            # and as a range rather than a `__date` lookup. See
            # `today_in_party_time` for why that matters here.
            start_of_day, tomorrow = today_in_party_time()
            rows = rows.filter(recorded_at__gte=start_of_day, recorded_at__lt=tomorrow)

        best: dict[str, DinoRunScore] = {}
        for row in rows:
            best.setdefault(row.player_key, row)
        return sorted(
            best.values(), key=lambda s: (-s.score, -s.distance, s.recorded_at)
        )[:limit]

    @classmethod
    def best_today(cls) -> "DinoRunScore | None":
        """
        The day's best run, for the design's "Best today 2,010 (Daudi)" line.

        Today rather than all time because the party is one day: a guest who
        has just run wants to know who to beat in the tent, and on the day
        itself the two are the same number anyway.
        """
        rows = cls.best(limit=1, today_only=True)
        return rows[0] if rows else None
