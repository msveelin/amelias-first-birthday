from django.contrib import admin

from .models import Event


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ("child_name", "starts_at", "city")

    def has_add_permission(self, request) -> bool:
        """One party, one row — it is created on first use, never added here."""
        return not Event.objects.exists()

    def has_delete_permission(self, request, obj=None) -> bool:
        return False
