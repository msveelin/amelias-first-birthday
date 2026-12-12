"""
The guest gallery, screens W4 and W5 (FR-W6, FR-W7).

Guests open it by typing their name as it appears on the guest list, look
through the photographs, and add their own. Nothing they add is visible to
anyone else until an admin has approved it.

**The name check is a soft gate, and it is worth being plain about that.**
Anybody who knows the name of a guest can type it and get in. There is no
password, because the design does not ask for one and a party of eighty
people cannot be given accounts. What the check does buy is that the gallery
is not simply open to the internet: the address can be shared or guessed, and
the next thing asked for is a name from a list the family wrote. That is the
level of protection the family asked for; it is not the level that would
protect something that mattered more than this does, and the photographs
should be understood that way.

The check is enforced on the server rather than only in the page, which is
the part that would otherwise be theatre.
"""
from django.db import models

from apps.guests.models import Guest
from apps.moderation import Moderated, Status


class Album(models.TextChoices):
    """The design's filter chips, minus "All" which is not a value."""

    FIRST_YEAR = "first_year", "First year"
    PARTY_DAY = "party_day", "Party day"
    PHOTO_HUNT = "photo_hunt", "Photo hunt"


class GalleryPhoto(Moderated):
    """
    A photograph a guest added.

    The photo-hunt album is not stored here. Approved hunt entries already
    exist as their own rows with their own approval, and copying them in
    would be two records of one photograph that could disagree about whether
    it is approved. The gallery reads them where they are — see
    `apps.gallery.views`.
    """

    album = models.CharField(max_length=20, choices=Album.choices, default=Album.PARTY_DAY)
    caption = models.CharField(max_length=160, blank=True)
    #: The keepsake copy: full resolution, nothing thrown away. This is the
    #: one a download link points at; `photo` is the copy screens use.
    original = models.ImageField(upload_to="gallery/", blank=True)
    photo = models.ImageField(upload_to="gallery/")
    thumbnail = models.ImageField(upload_to="gallery/", blank=True)
    width = models.PositiveSmallIntegerField(default=0)
    height = models.PositiveSmallIntegerField(default=0)
    #: The guest list row this upload was matched to, when there was one.
    #: Kept so the dashboard's "uploads" column can count them (screen AD2).
    guest = models.ForeignKey(
        Guest, on_delete=models.SET_NULL, null=True, blank=True, related_name="uploads"
    )

    class Meta(Moderated.Meta):
        indexes = [models.Index(fields=("status", "-created_at"))]

    def __str__(self) -> str:
        return f"{self.author_name} - {self.get_album_display()}"

    @classmethod
    def waiting_for(cls, author_key: str) -> int:
        """The design's "2 of your photos are waiting for approval"."""
        return cls.objects.filter(author_key=author_key, status=Status.WAITING).count()
