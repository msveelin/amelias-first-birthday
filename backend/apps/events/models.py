"""
The event itself.

One party, so one row: `Event.current()` creates it on first use with the
details from the SRS. Everything the site shows about *when and where* comes
from here, so the date is changed in one place rather than in the Angular
source.

Why two columns for the date line instead of formatting a timestamp: East
African Swahili counts hours from dawn, so 10:00 am reads "saa nne asubuhi",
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
            "starts_at": parse_datetime("2026-12-13T10:00:00+03:00"),
            "city": "Arusha",
            "date_line_en": "Sunday 13 December · 10:00 am · Arusha",
            "date_line_sw": "Jumapili 13 Desemba · Saa 4:00 asubuhi · Arusha",
        }
