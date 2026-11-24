"""
The guest list (FR-A2).

Guests never have an account. They type their name and the gallery opens, so
the name *is* the key — which is why it is stored twice: once exactly as the
admin entered it, for display, and once folded down to a lookup key, so
"Neema Mushi", "neema  mushi" and "NEEMA MUSHI" all find the same person.

That lookup only works if a key identifies one person, so the key is unique.
Two guests with the same name need a distinguishing middle name or initial.

There is no RSVP: the design dropped it (FR-W2 and FR-W3), and the list exists
to let the right people into the gallery.
"""
import re
import unicodedata

from django.db import models


def name_key(name: str) -> str:
    """
    Fold a typed name into a comparison key.

    Accents are stripped and runs of spaces, hyphens and apostrophes collapse,
    so a guest typing on a phone keyboard still gets in.
    """
    folded = unicodedata.normalize("NFKD", name or "")
    folded = "".join(c for c in folded if not unicodedata.combining(c))
    folded = re.sub(r"[\s'\u2019\-_.]+", " ", folded)
    return folded.strip().casefold()


class Guest(models.Model):
    class Group(models.TextChoices):
        FAMILY = "family", "Family"
        FRIENDS = "friends", "Friends"
        NEIGHBOURS = "neighbours", "Neighbours"
        OTHER = "other", "Other"

    name = models.CharField(max_length=80, help_text="As the guest will type it.")
    lookup_key = models.CharField(max_length=80, unique=True, editable=False)
    group = models.CharField(max_length=16, choices=Group.choices, default=Group.FAMILY)
    note = models.CharField(max_length=200, blank=True)

    gallery_opened_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text="First time this name opened the gallery (FR-W6).",
    )
    upload_count = models.PositiveIntegerField(
        default=0,
        help_text="Kept in step with the gallery app so the admin table stays one query.",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("name",)

    def __str__(self) -> str:
        return self.name

    def save(self, *args, **kwargs):
        self.name = " ".join((self.name or "").split())
        self.lookup_key = name_key(self.name)
        super().save(*args, **kwargs)

    @classmethod
    def find(cls, typed_name: str) -> "Guest | None":
        """The gallery name check (FR-W6). Returns None rather than raising."""
        key = name_key(typed_name)
        return cls.objects.filter(lookup_key=key).first() if key else None
