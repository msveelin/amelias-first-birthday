from django.contrib import admin

from .models import Guest


@admin.register(Guest)
class GuestAdmin(admin.ModelAdmin):
    list_display = ("name", "group", "gallery_opened_at", "upload_count")
    list_filter = ("group",)
    search_fields = ("name", "note")
