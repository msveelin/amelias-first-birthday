from django.contrib import admin

from .models import CharadesPrompt, CharadesRound, NappyAttempt, Team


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
