from rest_framework import serializers

from .models import Event


class EventSerializer(serializers.ModelSerializer):
    class Meta:
        model = Event
        fields = (
            "child_name",
            "starts_at",
            "venue_name",
            "city",
            "map_url",
            "date_line_en",
            "date_line_sw",
            "updated_at",
        )
        read_only_fields = ("updated_at",)
