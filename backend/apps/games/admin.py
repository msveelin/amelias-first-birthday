from django.contrib import admin

from .models import (
    BerryMatchLevel,
    BerryMatchScore,
    CharadesPrompt,
    CharadesRound,
    DinoRunScore,
    NappyAttempt,
    Song,
    SongGuess,
    Team,
)


@admin.register(NappyAttempt)
class NappyAttemptAdmin(admin.ModelAdmin):
    """A back door for fixing a time by hand; the host screen is the real tool."""

    list_display = ("changer_name", "elapsed_ms", "recorded_at", "recorded_by")
    search_fields = ("changer_name",)
    readonly_fields = ("changer_key", "recorded_at")


@admin.register(Team)
class TeamAdmin(admin.ModelAdmin):
    """
    Where the owner renames teams until the games config screen exists.

    The party's own team names matter, and seeded ones from a design mockup are
    no use to anybody on the day.
    """

    list_display = ("name", "position")
    ordering = ("position", "pk")


@admin.register(CharadesPrompt)
class CharadesPromptAdmin(admin.ModelAdmin):
    list_display = ("text_en", "text_sw", "category", "difficulty")
    list_filter = ("category", "difficulty")
    search_fields = ("text_en", "text_sw")


@admin.register(CharadesRound)
class CharadesRoundAdmin(admin.ModelAdmin):
    list_display = ("team", "performer_name", "outcome", "points", "seconds", "started_at")
    list_filter = ("outcome", "team")


@admin.register(Song)
class SongAdmin(admin.ModelAdmin):
    """
    Where the playlist gets built until the games config screen exists.

    Which fifteen songs to use is still an open question in the SRS, so nothing
    is seeded: a playlist invented here would be fifteen guesses at somebody
    else's party. Paste a YouTube link into `youtube_id` and the id is pulled
    out of it; then open the host screen and run the embed check, because a
    video that refuses to be embedded looks perfectly fine in this table.
    """

    list_display = (
        "title",
        "artist",
        "youtube_id",
        "position",
        "start_seconds",
        "clip_seconds",
        "embeddable",
    )
    list_editable = ("position", "start_seconds", "clip_seconds")
    ordering = ("position", "pk")
    readonly_fields = ("embeddable", "embed_checked_at")


@admin.register(SongGuess)
class SongGuessAdmin(admin.ModelAdmin):
    list_display = ("song", "team", "guessed_title", "guessed_artist", "outcome", "points")
    list_filter = ("outcome", "team")


@admin.register(BerryMatchLevel)
class BerryMatchLevelAdmin(admin.ModelAdmin):
    """
    Where the levels get tuned until the games config screen (AD4) exists.

    Five ship seeded and are meant to be edited, not added to: the five rows
    are a ladder, and a sixth with a goal picked at random would break it.
    """

    list_display = ("number", "goal", "moves", "kinds")
    list_editable = ("goal", "moves", "kinds")
    ordering = ("number",)


@admin.register(BerryMatchScore)
class BerryMatchScoreAdmin(admin.ModelAdmin):
    """
    The arcade's score list, and the place to delete a name that is not one.

    Nothing here is proof: scores are posted from a guest's phone with no
    sign-in. Obvious impossibilities are refused on the way in; the rest is
    what people said they scored.
    """

    list_display = ("player_name", "level", "score", "moves_used", "reached_goal", "recorded_at")
    list_filter = ("level", "reached_goal")
    search_fields = ("player_name",)
    readonly_fields = ("player_key", "recorded_at")


@admin.register(DinoRunScore)
class DinoRunScoreAdmin(admin.ModelAdmin):
    """
    Where a run comes off the board.

    Everything is read-only: a run is a thing that happened on a phone, and
    editing one here would quietly break the arithmetic the serializer refuses
    to accept on the way in. The useful action is deleting a row whose name is
    not a name, which the list page already offers.
    """

    list_display = ("player_name", "score", "distance", "strawberries", "golden", "ended_by", "recorded_at")
    list_filter = ("ended_by",)
    search_fields = ("player_name",)
    readonly_fields = (
        "player_name",
        "player_key",
        "score",
        "distance",
        "strawberries",
        "golden",
        "ran_for_ms",
        "ended_by",
        "recorded_at",
    )
