"""
The Berry Photo Hunt (FR-H5, screens A6, H4 and T4).

Guests are given a list of missions — "hug someone you just met", "find five
strawberries in one shot" — photograph them on their own phones, and the host
approves or rejects each photo from the laptop. Approved photos go up on the
television as tilted polaroids beside a leaderboard.

Three things about the shape of this are decisions rather than defaults.

**A hunter is a team or a person, and the leaderboard holds both.** The design
draws exactly that: "Team Daisies 40, Grace 30, Team Cherries 30, Daudi 20".
Forcing everyone into a team would have been tidier in the database and wrong
at the party, where an auntie with a phone is not going to join a team to take
one photograph.

**Points are on the mission, not on the entry.** What a mission is worth is
decided once, by whoever writes the mission, and an approval does not get to
set its own price. An entry stores the points it was awarded all the same, so
that re-pricing a mission next year cannot silently rewrite what happened at
this party.

**Nothing is public until the host has approved it.** That is the design's
rule for every guest submission, and here it is also the game: a photo on the
TV is the reward. See `apps/gallery/images.py` for why a random filename is
part of keeping that promise rather than a tidiness measure.
"""
from django.conf import settings
from django.db import models

from apps.guests.models import name_key

#: What an approved photo is worth when a mission does not say otherwise.
#: The design's A6 header reads "10 pts" after one approval.
DEFAULT_POINTS = 10


class HuntMission(models.Model):
    """
    One thing to photograph.

    Bilingual, like the schedule and the charades prompts, because a guest
    reads it off their own phone (NFR-15). An admin writes both columns; the
    guest screen falls back to English when the Swahili is empty, which is
    visible at a glance in the editor rather than discovered at the party.
    """

    title_en = models.CharField(max_length=80)
    title_sw = models.CharField(max_length=80, blank=True)
    description_en = models.CharField(max_length=160)
    description_sw = models.CharField(max_length=160, blank=True)
    points = models.PositiveSmallIntegerField(default=DEFAULT_POINTS)
    position = models.PositiveSmallIntegerField(
        default=0, help_text="The order missions are listed in on a guest's phone."
    )
    active = models.BooleanField(
        default=True,
        help_text="Switched off rather than deleted, so photos already taken for it keep their mission.",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("position", "pk")
        constraints = [
            models.UniqueConstraint(fields=("title_en",), name="hunt_mission_unique_title"),
        ]

    def __str__(self) -> str:
        return self.title_en


class HuntEntry(models.Model):
    """
    One photograph somebody submitted for one mission.

    Every submission is kept, including the rejected ones: "try again" is a
    state a guest can see and act on, and a deleted row would show them a
    mission they had already done with no explanation. The host can delete one
    outright when it needs to go.
    """

    class Status(models.TextChoices):
        WAITING = "waiting", "Waiting for the host"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Try again"

    mission = models.ForeignKey(
        HuntMission, on_delete=models.CASCADE, related_name="entries"
    )
    #: Who took it, as they typed it. A guest's phone holds no sign-in.
    hunter_name = models.CharField(max_length=80)
    #: The folded form, so "Mama Amina" and "mama  amina" are one hunter.
    hunter_key = models.CharField(max_length=80, db_index=True)
    team = models.ForeignKey(
        "games.Team",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="hunt_entries",
        help_text="Set when the hunter is playing for a team; the board shows the team instead.",
    )
    #: The keepsake copy: full resolution, nothing thrown away. This is the
    #: one a download link points at; `photo` is the copy screens use.
    original = models.ImageField(upload_to="hunt/", blank=True)
    photo = models.ImageField(upload_to="hunt/")
    thumbnail = models.ImageField(upload_to="hunt/", blank=True)
    width = models.PositiveSmallIntegerField(default=0)
    height = models.PositiveSmallIntegerField(default=0)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.WAITING)
    points = models.PositiveSmallIntegerField(
        default=0, help_text="Awarded on approval, from the mission's price at that moment."
    )
    submitted_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="hunt_reviews",
    )

    class Meta:
        ordering = ("-submitted_at",)
        indexes = [models.Index(fields=("status", "-submitted_at"))]

    def __str__(self) -> str:
        return f"{self.mission.title_en} - {self.hunter_name}"

    def save(self, *args, **kwargs):
        self.hunter_name = " ".join((self.hunter_name or "").split())
        self.hunter_key = name_key(self.hunter_name)
        super().save(*args, **kwargs)

    @property
    def credited_to(self) -> str:
        """The name this entry scores under: the team's, or the hunter's own."""
        return self.team.name if self.team_id else self.hunter_name

    @property
    def credit_key(self) -> str:
        """The leaderboard's grouping key for `credited_to`."""
        return f"team:{self.team_id}" if self.team_id else f"hunter:{self.hunter_key}"

    @classmethod
    def leaderboard(cls) -> list[dict]:
        """
        Who is winning, counting approved photos only.

        One mission counts once per hunter however many times they submit for
        it: without that, five photographs of the same hug would be fifty
        points, and the first person to notice would win the hunt. The host
        approving two entries for one mission is not an error worth refusing —
        two people on one team can both photograph the same thing — it just
        does not pay twice.
        """
        best: dict[str, dict] = {}
        for entry in (
            cls.objects.filter(status=cls.Status.APPROVED)
            .select_related("team", "mission")
            .order_by("submitted_at")
        ):
            row = best.setdefault(
                entry.credit_key,
                {"name": entry.credited_to, "points": 0, "approved": 0, "missions": set()},
            )
            row["approved"] += 1
            if entry.mission_id not in row["missions"]:
                row["missions"].add(entry.mission_id)
                row["points"] += entry.points

        rows = [
            {"name": row["name"], "points": row["points"], "approved": row["approved"]}
            for row in best.values()
        ]
        rows.sort(key=lambda row: (-row["points"], -row["approved"], row["name"].casefold()))
        return [{"rank": position, **row} for position, row in enumerate(rows, start=1)]

    @classmethod
    def counts(cls) -> dict[str, int]:
        """The three pills on the host's screen."""
        tally = {status: 0 for status in cls.Status.values}
        for row in cls.objects.values("status").annotate(total=models.Count("pk")):
            tally[row["status"]] = row["total"]
        return tally
