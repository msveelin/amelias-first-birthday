"""
Guess That Song (FR-H4).

A short clip plays on the host's laptop, teams write down the title and the
artist on their own phones, and the host marks each guess. The clip is a
YouTube embed, which brings two constraints that are not ours to negotiate:
the player has to stay visible and unobscured at 200x200 or larger, and some
videos simply refuse to be embedded at all. Both are handled on the host
screen; see docs/architecture/0006-youtube-clips.md.

Nothing is seeded. Which fifteen songs to use is still an open question in the
SRS, and a playlist invented here would be fifteen guesses at somebody else's
party. The owner adds them, and the embed check tells them which ones will
actually play before the day rather than in front of the guests.
"""
import re

from django.conf import settings
from django.db import models

#: A YouTube id is eleven characters of base64url. Anything else is not one.
YOUTUBE_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")

#: Where a YouTube id can hide in something pasted from a browser.
_URL_PATTERNS = (
    re.compile(r"(?:youtube\.com|youtube-nocookie\.com)/watch\?(?:.*&)?v=([A-Za-z0-9_-]{11})"),
    re.compile(r"youtu\.be/([A-Za-z0-9_-]{11})"),
    re.compile(r"(?:youtube\.com|youtube-nocookie\.com)/embed/([A-Za-z0-9_-]{11})"),
    re.compile(r"(?:youtube\.com|youtube-nocookie\.com)/shorts/([A-Za-z0-9_-]{11})"),
)


def youtube_id_from(value: str) -> str | None:
    """
    The id in whatever the owner pasted, or None.

    They will paste a watch URL, a share link or a bare id, and asking a person
    to extract eleven characters by hand is asking for a playlist with one
    broken row in it.
    """
    text = (value or "").strip()
    if YOUTUBE_ID.match(text):
        return text
    for pattern in _URL_PATTERNS:
        found = pattern.search(text)
        if found:
            return found.group(1)
    return None


class Song(models.Model):
    """
    One clip in the playlist.

    Title and artist are not translated. A song's name is its name, whatever
    language the party is being run in, and a Swahili song does not have an
    English title waiting to be filled in.
    """

    class Embeddable(models.TextChoices):
        UNKNOWN = "unknown", "Not checked yet"
        OK = "ok", "Embeds OK"
        BLOCKED = "blocked", "Embedding blocked"

    youtube_id = models.CharField(
        max_length=11, help_text="Eleven characters. Paste a link and it will be pulled out."
    )
    title = models.CharField(max_length=160)
    artist = models.CharField(max_length=160, blank=True)
    start_seconds = models.PositiveSmallIntegerField(
        default=0, help_text="Where the clip starts. The chorus is usually a kinder guess."
    )
    clip_seconds = models.PositiveSmallIntegerField(default=15, help_text="How long it plays for.")
    position = models.PositiveSmallIntegerField(default=0, help_text="Playlist order.")
    embeddable = models.CharField(
        max_length=8, choices=Embeddable.choices, default=Embeddable.UNKNOWN
    )
    embed_checked_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("position", "pk")
        constraints = [
            models.UniqueConstraint(fields=("youtube_id",), name="song_unique_youtube_id"),
        ]

    def __str__(self) -> str:
        return f"{self.title} - {self.artist}" if self.artist else self.title

    def save(self, *args, **kwargs):
        self.title = " ".join((self.title or "").split())
        self.artist = " ".join((self.artist or "").split())
        super().save(*args, **kwargs)


class SongGuess(models.Model):
    """
    What a team sent in for one song, and what the host made of it.

    One row per team per song: a team that changes its mind replaces its own
    guess rather than adding another, which is also what keeps the host's list
    to one line per team however many times a phone is prodded.

    The host judges by eye against the title and artist on their own screen.
    Matching free text to a song title automatically is a worse idea than it
    sounds: "Malaika" and "malaika (live)" and a typo are all the same answer
    to a room full of people, and none of them match a string comparison.
    """

    class Outcome(models.TextChoices):
        PENDING = "pending", "Not marked yet"
        CORRECT = "correct", "Right"
        WRONG = "wrong", "Wrong"

    song = models.ForeignKey(Song, on_delete=models.CASCADE, related_name="guesses")
    team = models.ForeignKey("games.Team", on_delete=models.CASCADE, related_name="song_guesses")
    guessed_title = models.CharField(max_length=160, blank=True)
    guessed_artist = models.CharField(max_length=160, blank=True)
    outcome = models.CharField(max_length=8, choices=Outcome.choices, default=Outcome.PENDING)
    points = models.SmallIntegerField(default=0)
    submitted_at = models.DateTimeField(auto_now_add=True)
    judged_at = models.DateTimeField(null=True, blank=True)
    judged_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="song_guesses_judged",
    )

    class Meta:
        ordering = ("submitted_at",)
        constraints = [
            models.UniqueConstraint(fields=("song", "team"), name="song_guess_one_per_team"),
        ]
        verbose_name_plural = "song guesses"

    def __str__(self) -> str:
        return f"{self.team} on {self.song}"

    def save(self, *args, **kwargs):
        self.guessed_title = " ".join((self.guessed_title or "").split())
        self.guessed_artist = " ".join((self.guessed_artist or "").split())
        super().save(*args, **kwargs)

    @property
    def parts(self) -> list[str]:
        """Which halves of the answer the team actually attempted."""
        attempted = []
        if self.guessed_title:
            attempted.append("title")
        if self.guessed_artist:
            attempted.append("artist")
        return attempted

    def award(self) -> int:
        """
        One point for each half of the answer the team filled in.

        The design draws a single tick labelled "+1", which leaves no way to
        say that a team got the artist but not the title. Scoring what they
        actually attempted keeps the host's job to one tap while letting the
        round history mean something: "Cherries (artist)" is one point, and
        "Strawberries (title + artist)" is two.
        """
        return len(self.parts)
