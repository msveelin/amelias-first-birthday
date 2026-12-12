"""
The event itself.

One party, so one row: `Event.current()` creates it on first use with the
details from the SRS. Everything the site shows about *when and where* comes
from here, so the date is changed in one place rather than in the Angular
source.

Why two columns for the date line instead of formatting a timestamp: East
African Swahili counts hours from dawn, so 1:00 pm reads "saa saba mchana",
which no date formatter will produce. Phrasing that an admin can edit is
simpler and safer than a locale rule nobody will maintain.
"""
from django.db import models
from django.utils import timezone


class Event(models.Model):
    child_name = models.CharField(max_length=60, default="Amelia")
    starts_at = models.DateTimeField(
        help_text="Stored in UTC; entered and shown in East Africa Time.",
    )
    venue_name = models.CharField(max_length=120, blank=True)
    city = models.CharField(max_length=80, default="Arusha")
    map_url = models.URLField(blank=True)
    site_base_url = models.URLField(
        blank=True,
        help_text=(
            "Where the site answers on the day, e.g. https://ourlittleberry.site. "
            "The printed QR codes are built from this, so a wrong value means "
            "codes nobody can scan."
        ),
    )

    date_line_en = models.CharField(max_length=160, blank=True)
    date_line_sw = models.CharField(max_length=160, blank=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "event"
        verbose_name_plural = "event"

    def __str__(self) -> str:
        return f"{self.child_name} · {timezone.localtime(self.starts_at):%d %b %Y %H:%M}"

    def save(self, *args, **kwargs):
        """There is one party. Keep it on one row so nothing can fork."""
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def current(cls) -> "Event":
        event, _ = cls.objects.get_or_create(pk=1, defaults=cls.seed())
        return event

    @staticmethod
    def seed() -> dict:
        """The details as the SRS states them, used only on first run."""
        from django.utils.dateparse import parse_datetime

        return {
            "child_name": "Amelia",
            "starts_at": parse_datetime("2026-12-12T13:00:00+03:00"),
            "city": "Arusha",
            "date_line_en": "Saturday 12 December · 1:00 pm – 4:00 pm · Arusha",
            "date_line_sw": "Jumamosi 12 Desemba · Saa 7:00 mchana – 10:00 jioni · Arusha",
        }


class ScheduleItem(models.Model):
    """
    One line of the party schedule (FR-W1), screen W1.

    The time is a time of day, not an instant: the party is one afternoon in
    one place, and "13:30" is what a guest reads off the page. Storing a full
    timestamp would invite a timezone bug for no gain.

    Titles and descriptions are stored in both languages rather than in the
    Angular strings, because the owner writes them and may change them on the
    morning (NFR-15).
    """

    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name="schedule")
    at = models.TimeField("time of day", help_text="East Africa Time.")
    position = models.PositiveSmallIntegerField(
        default=0,
        help_text="Breaks ties between two items at the same time.",
    )

    title_en = models.CharField(max_length=80)
    title_sw = models.CharField(max_length=80, blank=True)
    description_en = models.CharField(max_length=240, blank=True)
    description_sw = models.CharField(max_length=240, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ("at", "position", "pk")

    def __str__(self) -> str:
        return f"{self.at:%H:%M} {self.title_en}"
