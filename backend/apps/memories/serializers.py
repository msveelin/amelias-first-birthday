"""Memory timeline serializers (FR-W5)."""
from rest_framework import serializers

from apps.gallery.images import BadPhoto, process

from .models import Memory


class MemorySerializer(serializers.ModelSerializer):
    """
    One moment, both languages at once.

    The photograph goes through the same pipeline a guest's upload does, for
    the same reasons — a family photo of a baby carries the same GPS in its
    EXIF as any other, and this one is going on a public page.
    """

    photo_url = serializers.SerializerMethodField()
    thumbnail_url = serializers.SerializerMethodField()
    original_url = serializers.SerializerMethodField()
    #: Write-only: the upload. The two URLs above are what comes back.
    photo = serializers.ImageField(write_only=True, required=False)

    class Meta:
        model = Memory
        fields = (
            "id",
            "age_label_en",
            "age_label_sw",
            "happened_on",
            "title_en",
            "title_sw",
            "caption_en",
            "caption_sw",
            "photo",
            "photo_url",
            "thumbnail_url",
            "original_url",
            "width",
            "height",
            "published",
        )
        read_only_fields = ("id", "photo_url", "thumbnail_url", "original_url", "width", "height")

    def get_photo_url(self, memory: Memory) -> str:
        return memory.photo.url if memory.photo else ""

    def get_thumbnail_url(self, memory: Memory) -> str:
        return memory.thumbnail.url if memory.thumbnail else ""

    def get_original_url(self, memory: Memory) -> str:
        return memory.original.url if memory.original else self.get_photo_url(memory)

    def validate(self, attrs):
        upload = attrs.pop("photo", None)
        if upload is not None:
            try:
                attrs["_processed"] = process(upload)
            except BadPhoto as refusal:
                raise serializers.ValidationError(
                    {"photo": ["That file cannot be used as a photo."], "code": str(refusal)}
                ) from None
        return attrs

    def _attach(self, memory: Memory, processed) -> None:
        memory.original.save(processed.original.name, processed.original, save=False)
        memory.photo.save(processed.display.name, processed.display, save=False)
        memory.thumbnail.save(processed.thumb.name, processed.thumb, save=False)
        memory.width = processed.width
        memory.height = processed.height

    def create(self, validated):
        processed = validated.pop("_processed", None)
        memory = Memory(**validated)
        if processed:
            self._attach(memory, processed)
        memory.save()
        return memory

    def update(self, memory, validated):
        processed = validated.pop("_processed", None)
        for field, value in validated.items():
            setattr(memory, field, value)
        if processed:
            # The old files go, or every edit leaves a copy behind.
            memory.original.delete(save=False)
            memory.photo.delete(save=False)
            memory.thumbnail.delete(save=False)
            self._attach(memory, processed)
        memory.save()
        return memory
