from django.contrib import admin

from .models import NappyAttempt


@admin.register(NappyAttempt)
class NappyAttemptAdmin(admin.ModelAdmin):
    """A back door for fixing a time by hand; the host screen is the real tool."""

    list_display = ("changer_name", "elapsed_ms", "recorded_at", "recorded_by")
    search_fields = ("changer_name",)
    readonly_fields = ("changer_key", "recorded_at")
