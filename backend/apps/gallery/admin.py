from django.contrib import admin

from .models import GalleryPhoto


@admin.register(GalleryPhoto)
class GalleryPhotoAdmin(admin.ModelAdmin):
    """The uploads. Screen AD3 is the real tool; this is the back door."""

    list_display = ("author_name", "album", "status", "created_at", "reviewed_by")
    list_filter = ("status", "album")
    search_fields = ("author_name", "caption")
    readonly_fields = (
        "author_key",
        "photo",
        "thumbnail",
        "width",
        "height",
        "guest",
        "created_at",
        "reviewed_at",
        "reviewed_by",
    )
