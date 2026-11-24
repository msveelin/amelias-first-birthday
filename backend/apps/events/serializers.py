from rest_framework import serializers

from .models import Event, ScheduleItem


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = (
            "child_name",
            "starts_at",
            "venue_name",
            "city",
            "map_url",
            "site_base_url",
            "date_line_en",
            "date_line_sw",
            "updated_at",
        )
        read_only_fields = ("updated_at",)


class ScheduleItemSerializer(serializers.ModelSerializer):
    """
    One schedule line (FR-W1).

    `at` is sent as `HH:MM` both ways: that is what the admin types and what a
    guest reads, and seconds in a party schedule would be noise.
    """

    at = serializers.TimeField(format="%H:%M", input_formats=["%H:%M", "%H:%M:%S"])

    class Meta:
        model = ScheduleItem
        fields = (
            "id",
            "at",
            "position",
            "title_en",
            "title_sw",
            "description_en",
            "description_sw",
        )

    def validate_title_en(self, value: str) -> str:
        title = " ".join(value.split())
        if not title:
            raise serializers.ValidationError("A schedule item needs a title.")
        return title

    def create(self, validated):
        validated["event"] = Event.current()
        return super().create(validated)
