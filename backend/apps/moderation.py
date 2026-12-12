"""
The one shape every guest submission has.

Four things on this site are written by guests and shown to everyone: a
guestbook note (FR-W8), a birthday wish (FR-W10), a prediction (FR-W9) and a
gallery photo (FR-W6). The design's rule for all four is the same — "nothing
shows until you approve it", written across the top of screen AD3 — and so is
the shape: who wrote it, when, whether an admin has looked at it, and which
admin.

That is an abstract model rather than four copies, because the approval queue
has to treat them identically and a fifth kind of submission should not be a
chance to spell the same four fields differently. It is in `apps/` rather than
in one app because no app owns it: the guestbook would be an odd home for the
gallery's photos.

Rejected rows are kept. A rejection is a decision somebody made, and an admin
who rejects by mistake at a party should be able to put it back rather than
asking the guest to write it again. Deleting is a separate, deliberate act.
"""
from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.guests.models import name_key


class Status(models.TextChoices):
    WAITING = "waiting", "Waiting for approval"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class Moderated(models.Model):
    """Written by a guest, shown to nobody until an admin says so."""

    author_name = models.CharField(max_length=80)
    #: The folded form, so one guest is one guest across spellings. Not a
    #: key to anything — a guest has no sign-in — but it is what lets a
    #: screen show somebody their own submissions.
    author_key = models.CharField(max_length=80, db_index=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.WAITING)
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )

    class Meta:
        abstract = True
        ordering = ("-created_at",)

    def save(self, *args, **kwargs):
        self.author_name = " ".join((self.author_name or "").split())
        self.author_key = name_key(self.author_name)
        super().save(*args, **kwargs)

    def review(self, decision: str, by=None) -> None:
        """Approve or reject, stamping who did it and when."""
        self.status = Status.APPROVED if decision == "approve" else Status.REJECTED
        self.reviewed_at = timezone.now()
        self.reviewed_by = by
        self.save()

    @classmethod
    def approved(cls):
        return cls.objects.filter(status=Status.APPROVED)

    @classmethod
    def waiting_count(cls) -> int:
        return cls.objects.filter(status=Status.WAITING).count()
