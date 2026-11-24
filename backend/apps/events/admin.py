from django.contrib import admin

from .models import Event, ScheduleItem


class ScheduleItemInline(admin.TabularInline):
    model = ScheduleItem
    extra = 1
    fields = ("at", "position", "title_en", "title_sw", "description_en", "description_sw")


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ("child_name", "starts_at", "city")
    inlines = (ScheduleItemInline,)

    def has_add_permission(self, request) -> bool:
        """One party, one row — it is created on first use, never added here."""
        return not Event.objects.exists()

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


@admin.register(ScheduleItem)
class ScheduleItemAdmin(admin.ModelAdmin):
    list_display = ("at", "title_en", "position")
    ordering = ("at", "position")
