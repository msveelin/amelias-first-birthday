"""
Berry Heads Up (screens A4 and A5).

One guest holds a phone on their forehead; everyone else acts out or describes
the word on it. Tilt the phone down for "got it", up for "pass". It is played
on one guest's own handset with nobody signed in, like the other two arcade
games.

Two decisions about the words are worth stating.

**They are their own bank, not the charades prompts.** The admin's game config
screen lists "Charades prompts" and "Heads Up words" as separate tabs, and the
two games want different things from a word: charades is mimed in silence, so
"Changing a nappy in the dark" is a good prompt and a terrible Heads Up word.
Heads Up is described out loud by a room full of people, so it wants nouns.

**A round is dealt a whole deck, not a word at a time.** The phone is on
somebody's forehead and the next word has to be there the instant they tilt;
a request per word would put the party's wifi between a guest and the game.
So the deck comes down once when the round starts and the rest happens on the
phone.
"""
import random

from django.db import models

from apps.guests.models import name_key


class Category(models.TextChoices):
    """The ten categories from the design handoff's A4 chips."""

    BABY_THINGS = "baby_things", "Baby things"
    ANIMALS = "animals", "Animals"
    FOOD = "food", "Food"
    CARTOONS = "cartoons", "Disney & cartoons"
    TANZANIA = "tanzania", "Tanzania"
    FAMILY = "family", "Family"
    EVERYDAY = "everyday", "Everyday life"
    FUNNY = "funny", "Funny situations"
    MUSIC = "music", "Music"
    BIRTHDAY = "birthday", "Birthday theme"


class Difficulty(models.TextChoices):
    EASY = "easy", "Easy"
    MEDIUM = "medium", "Medium"
    HARD = "hard", "Hard"


#: What the three round lengths are, in seconds (design: 30 / 60 / 90).
ROUND_SECONDS = (30, 60, 90)

#: How many words a deck holds.
#:
#: A fast player gets through a word every three seconds or so, which is
#: twenty in a minute and thirty in the longest round. Forty is enough that
#: nobody reaches the end of the deck, and small enough to be one small
#: response rather than the whole word bank.
DECK_SIZE = 40

#: What each answer is worth. A pass costs a point, which is the design's
#: own arithmetic: "5 correct − 2 passes" under a score of 3.
POINTS_CORRECT = 1
POINTS_PASS = -1


class HeadsUpWord(models.Model):
    """One thing to get your team to say."""

    text_en = models.CharField(max_length=80)
    text_sw = models.CharField(max_length=80, blank=True)
    category = models.CharField(max_length=20, choices=Category.choices)
    difficulty = models.CharField(
        max_length=10, choices=Difficulty.choices, default=Difficulty.MEDIUM
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("category", "difficulty", "pk")
        constraints = [
            models.UniqueConstraint(fields=("text_en",), name="heads_up_word_unique_text"),
        ]

    def __str__(self) -> str:
        return self.text_en

    @classmethod
    def deck(cls, category: str, difficulty: str, size: int = DECK_SIZE) -> list["HeadsUpWord"]:
        """
        A round's worth of words: the chosen difficulty first, then the rest
        of the category.

        The fallback is the point of this. A party's word bank is written by
        hand and will always be uneven — nine hard words about Tanzania and
        thirty easy ones — and a round that runs out of words thirty seconds
        in is a round that ends by accident. Widening to the category keeps
        the game going, and keeps the difficulty meaningful while the chosen
        band lasts, which is the part the player actually experiences.

        Each band is shuffled, so two rounds in a row are not the same list.
        """
        chosen = list(cls.objects.filter(category=category, difficulty=difficulty))
        random.shuffle(chosen)
        if len(chosen) >= size:
            return chosen[:size]

        rest = list(cls.objects.filter(category=category).exclude(difficulty=difficulty))
        random.shuffle(rest)
        return (chosen + rest)[:size]

    @classmethod
    def stock(cls) -> list[dict]:
        """How many words each category holds, per difficulty, for the chips."""
        counts = {
            category: {difficulty: 0 for difficulty in Difficulty.values}
            for category in Category.values
        }
        for row in cls.objects.values("category", "difficulty").annotate(
            total=models.Count("pk")
        ):
            counts[row["category"]][row["difficulty"]] = row["total"]
        return [
            {"code": category, "counts": counts[category], "total": sum(counts[category].values())}
            for category in Category.values
        ]


class HeadsUpScore(models.Model):
    """
    A finished round, saved from the phone that played it.

    `score` is stored rather than worked out on read, because what a pass cost
    is a rule that may be tuned between now and the party, and a board that
    silently re-prices last week's rounds would be lying about them. It is
    still checked against the two counts on the way in — see the serializer.
    """

    player_name = models.CharField(max_length=80)
    player_key = models.CharField(max_length=80, db_index=True)
    category = models.CharField(max_length=20, choices=Category.choices)
    difficulty = models.CharField(max_length=10, choices=Difficulty.choices)
    seconds = models.PositiveSmallIntegerField()
    correct = models.PositiveSmallIntegerField(default=0)
    passed = models.PositiveSmallIntegerField(default=0)
    score = models.SmallIntegerField(default=0)
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-score", "-correct", "recorded_at")
        indexes = [models.Index(fields=("-score", "recorded_at"))]

    def __str__(self) -> str:
        return f"{self.player_name} - {self.score}"

    def save(self, *args, **kwargs):
        self.player_name = " ".join((self.player_name or "").split())
        self.player_key = name_key(self.player_name)
        super().save(*args, **kwargs)

    @classmethod
    def best(cls, limit: int = 10) -> list["HeadsUpScore"]:
        """
        The board: one row per player, their best round.

        The same rule as Nappy Dash's leaderboard, and for the same reason —
        a player who has a poor second go should not lose their good first
        one from the board.
        """
        best: dict[str, HeadsUpScore] = {}
        for row in cls.objects.all():
            held = best.get(row.player_key)
            if held is None or (row.score, row.correct) > (held.score, held.correct):
                best[row.player_key] = row
        rows = sorted(best.values(), key=lambda row: (-row.score, -row.correct, row.recorded_at))
        return rows[:limit]


def score_for(correct: int, passed: int) -> int:
    """The one place the arithmetic lives, for the engine and the server both."""
    return correct * POINTS_CORRECT + passed * POINTS_PASS


def rules_payload() -> dict:
    """What the phone is handed so the two ends cannot drift apart."""
    return {
        "points_correct": POINTS_CORRECT,
        "points_pass": POINTS_PASS,
        "round_seconds": list(ROUND_SECONDS),
        "deck_size": DECK_SIZE,
    }
