"""
The three things guests write, screens W6, W7 and W8.

A guestbook note (FR-W8), a birthday wish (FR-W10) and a prediction (FR-W9).
All three share the approval shape in `apps.moderation`; what differs is what
they hold and where they are read.

**A wish and a guestbook note are kept apart even though their rows look the
same.** They are different things to the people writing them — a wish is a
line, a note is a letter Amelia reads in twenty years — they are shown
differently (a two-column wall against a stack of tilted cards), and the
design gives each its own screen. One table with a `kind` column would save
nothing and would make "all the guestbook notes" a filter rather than a fact.
"""
from django.db import models

from apps.moderation import Moderated


class GuestbookEntry(Moderated):
    """A note for Amelia to read one day (FR-W8, screen W6)."""

    message = models.TextField(max_length=600)

    class Meta(Moderated.Meta):
        verbose_name_plural = "guestbook entries"
        indexes = [models.Index(fields=("status", "-created_at"))]

    def __str__(self) -> str:
        return f"{self.author_name}: {self.message[:40]}"


class Wish(Moderated):
    """A line for the wishing wall (FR-W10, screen W8)."""

    message = models.CharField(max_length=160)

    class Meta(Moderated.Meta):
        verbose_name_plural = "wishes"
        indexes = [models.Index(fields=("status", "-created_at"))]

    def __str__(self) -> str:
        return f"{self.author_name}: {self.message[:40]}"


class PredictionQuestion(models.Model):
    """
    One of the questions on screen W7.

    Bilingual and editable, because the four the design draws are examples and
    the family may want their own. `placeholder` is the grey text in the empty
    answer pill — "Type your guess", "Pick a month" — which is part of the
    question rather than part of the form.
    """

    text_en = models.CharField(max_length=120)
    text_sw = models.CharField(max_length=120, blank=True)
    placeholder_en = models.CharField(max_length=60, blank=True)
    placeholder_sw = models.CharField(max_length=60, blank=True)
    position = models.PositiveSmallIntegerField(default=0)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ("position", "pk")

    def __str__(self) -> str:
        return self.text_en


class Prediction(Moderated):
    """
    One guest's answer to one question.

    A row per answer rather than a row per guest with a bag of answers in it,
    because the approval queue approves things one at a time: screen AD3
    lists "Prediction · Joseph Massawe · First word: "Baba", obviously" as a
    single item with its own Approve and Reject. A guest who writes something
    unsuitable in one box should not have their other three thrown away with
    it.

    "Seal my predictions" still sends them together — see the serializer.
    """

    question = models.ForeignKey(
        PredictionQuestion, on_delete=models.CASCADE, related_name="predictions"
    )
    answer = models.CharField(max_length=120)

    class Meta(Moderated.Meta):
        indexes = [models.Index(fields=("status", "-created_at"))]
        constraints = [
            #: One answer per person per question. A guest who comes back and
            #: changes their mind replaces their answer rather than adding a
            #: second one the wall would show beside the first.
            models.UniqueConstraint(
                fields=("question", "author_key"), name="prediction_one_per_guest"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.author_name}: {self.answer[:40]}"
