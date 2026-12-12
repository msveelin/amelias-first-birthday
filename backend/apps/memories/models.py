"""
The memory timeline, screen W3 (FR-W5).

Amelia's first year as a list of moments: an age pill, a date, a photograph
and a handwritten caption. Written by the family rather than by guests, which
is the one thing that makes this app different from the gallery next door —
there is nothing to approve, because whoever can add one is already an admin.

Bilingual, like the schedule and the hunt's missions, and for the same reason:
a guest reads it on their own phone and the page falls back to English where
the Swahili has not been written.
"""
from django.db import models


class Memory(models.Model):
    """One moment on the timeline."""

    #: "Day one", "3 months" — a label rather than a number, because the
    #: design's first row is not an age at all and arithmetic would not
    #: produce "Day one" from a date of birth without special cases.
    age_label_en = models.CharField(max_length=40)
    age_label_sw = models.CharField(max_length=40, blank=True)
    happened_on = models.DateField(
        help_text="Used to order the timeline, and shown as the month and year."
    )
    title_en = models.CharField(max_length=80)
    title_sw = models.CharField(max_length=80, blank=True)
    caption_en = models.CharField(max_length=160, blank=True)
    caption_sw = models.CharField(max_length=160, blank=True)
    #: The keepsake copy: full resolution, nothing thrown away. This is the
    #: one a download link points at; `photo` is the copy screens use.
    original = models.ImageField(upload_to="memories/", blank=True)
    photo = models.ImageField(upload_to="memories/", blank=True)
    thumbnail = models.ImageField(upload_to="memories/", blank=True)
    width = models.PositiveSmallIntegerField(default=0)
    height = models.PositiveSmallIntegerField(default=0)
    published = models.BooleanField(
        default=True, help_text="Unpublished memories are only visible here."
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        #: Oldest first: a timeline of a first year reads forwards, from the
        #: day she arrived. Every other list in this project is newest-first,
        #: which is why this is worth saying out loud.
        ordering = ("happened_on", "pk")
        verbose_name_plural = "memories"

    def __str__(self) -> str:
        return f"{self.age_label_en} - {self.title_en}"
