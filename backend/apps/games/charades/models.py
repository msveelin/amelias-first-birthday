"""
Strawberry Charades (FR-H3).

One person acts, their team guesses, nobody talks. The host runs the clock and
awards the point; the prompt goes to the performer's phone and to no other
screen.

Prompts are kept in both languages, like the schedule, because they are shown
to a guest rather than to an admin. A performer reading a prompt in a language
they do not use is being asked to mime a translation.
"""
import random

from django.conf import settings
from django.db import models


class Category(models.TextChoices):
    """The nine categories from the design handoff."""

    BABY_THINGS = "baby_things", "Baby things"
    ANIMALS = "animals", "Animals"
    MOVIES = "movies", "Movies"
    EVERYDAY = "everyday", "Everyday"
    FAMILY = "family", "Family"
    FUNNY = "funny", "Funny"
    DISNEY = "disney", "Disney"
    TANZANIAN = "tanzanian", "Tanzanian culture"
    BIRTHDAY = "birthday", "Birthday"


class Difficulty(models.TextChoices):
    EASY = "easy", "Easy"
    MEDIUM = "medium", "Medium"
    HARD = "hard", "Hard"


class CharadesPrompt(models.Model):
    """One thing to act out."""

    text_en = models.CharField(max_length=120)
    text_sw = models.CharField(max_length=120, blank=True)
    category = models.CharField(max_length=20, choices=Category.choices)
    difficulty = models.CharField(max_length=10, choices=Difficulty.choices, default=Difficulty.MEDIUM)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("category", "difficulty", "pk")
        constraints = [
            models.UniqueConstraint(fields=("text_en",), name="charades_prompt_unique_text"),
        ]

    def __str__(self) -> str:
        return self.text_en

    @classmethod
    def draw(cls, category: str, difficulty: str) -> "CharadesPrompt | None":
        """
        The next prompt for a category and difficulty.

        Anything not used yet comes first, picked at random so two parties do
        not run in the same order. Once the pile is exhausted it starts again
        with whatever has been waiting longest, because a party should not stop
        dead for lack of prompts.
        """
        pool = cls.objects.filter(category=category, difficulty=difficulty)
        unused = list(pool.filter(charades_rounds__isnull=True))
        if unused:
            return random.choice(unused)
        return pool.order_by("charades_rounds__started_at").first()


class CharadesRound(models.Model):
    """
    One performance, once it is over.

    A round is written when the host presses Correct, Incorrect or Skip, or
    when the clock runs out, so the scoreboard is a record of what happened
    rather than a tally somebody has to keep in step.
    """

    class Outcome(models.TextChoices):
        CORRECT = "correct", "Guessed"
        INCORRECT = "incorrect", "Not guessed"
        SKIPPED = "skipped", "Skipped"
        TIMED_OUT = "timed_out", "Ran out of time"

    team = models.ForeignKey(
        "games.Team", on_delete=models.CASCADE, related_name="charades_rounds"
    )
    prompt = models.ForeignKey(
        CharadesPrompt,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="charades_rounds",
        help_text="Kept so a prompt is not drawn twice in one party.",
    )
    performer_name = models.CharField(max_length=80, blank=True)
    outcome = models.CharField(max_length=12, choices=Outcome.choices)
    points = models.SmallIntegerField(default=0)
    seconds = models.PositiveSmallIntegerField(
        default=0, help_text="How long the performance ran, for the scores screen."
    )
    started_at = models.DateTimeField(auto_now_add=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="charades_rounds",
    )

    class Meta:
        ordering = ("-started_at",)

    def __str__(self) -> str:
        return f"{self.team} - {self.get_outcome_display()}"

    #: What each outcome is worth. Only a guess scores (design: "Correct +1").
    POINTS = {
        Outcome.CORRECT: 1,
        Outcome.INCORRECT: 0,
        Outcome.SKIPPED: 0,
        Outcome.TIMED_OUT: 0,
    }
