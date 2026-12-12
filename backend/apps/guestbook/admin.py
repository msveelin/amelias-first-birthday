from django.contrib import admin

from .models import GuestbookEntry, Prediction, PredictionQuestion, Wish


class SubmissionAdmin(admin.ModelAdmin):
    """
    What the three written submissions share.

    `status` stays editable — this is the place to put right an approval made
    by mistake once the party is over — but the name key and the review stamp
    are worked out on the way in and are not somebody's to type.
    """

    list_filter = ("status",)
    search_fields = ("author_name",)
    readonly_fields = ("author_key", "created_at", "reviewed_at", "reviewed_by")


@admin.register(GuestbookEntry)
class GuestbookEntryAdmin(SubmissionAdmin):
    list_display = ("author_name", "status", "created_at")


@admin.register(Wish)
class WishAdmin(SubmissionAdmin):
    list_display = ("author_name", "message", "status", "created_at")


@admin.register(PredictionQuestion)
class PredictionQuestionAdmin(admin.ModelAdmin):
    """The four questions on screen W7. Both languages side by side."""

    list_display = ("position", "text_en", "text_sw", "active")
    list_display_links = ("text_en",)
    list_editable = ("position", "active")
    ordering = ("position", "pk")


@admin.register(Prediction)
class PredictionAdmin(SubmissionAdmin):
    list_display = ("author_name", "question", "answer", "status", "created_at")
    list_filter = ("status", "question")
