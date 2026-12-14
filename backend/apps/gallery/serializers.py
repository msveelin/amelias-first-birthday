"""Gallery serializers (FR-W6, FR-W7)."""
from rest_framework import serializers

from apps.guests.models import Guest
from apps.moderation import Status

from .images import BadPhoto, process
from .models import Album, GalleryPhoto


class PhotoSerializer(serializers.ModelSerializer):
    """An approved photograph, as a guest's phone sees it."""

    photo_url = serializers.SerializerMethodField()
    thumbnail_url = serializers.SerializerMethodField()
    #: Where a download goes: the full-quality copy, not the 1600px one the
    #: grid draws. The two are different files for exactly this reason.
    original_url = serializers.SerializerMethodField()

    class Meta:
        model = GalleryPhoto
        fields = (
            "id",
            "album",
            "caption",
            "author_name",
            "photo_url",
            "thumbnail_url",
            "original_url",
            "width",
            "height",
            "status",
            "created_at",
        )
        read_only_fields = fields

    def get_photo_url(self, photo: GalleryPhoto) -> str:
        return photo.photo.url if photo.photo else ""

    def get_thumbnail_url(self, photo: GalleryPhoto) -> str:
        return photo.thumbnail.url if photo.thumbnail else ""

    def get_original_url(self, photo: GalleryPhoto) -> str:
        # Falls back to the display copy for rows stored before originals
        # were kept, so an old photo still has something to download.
        return photo.original.url if photo.original else self.get_photo_url(photo)


class UploadSerializer(serializers.Serializer):
    """
    A guest adding a photograph.

    The name is checked against the guest list again here, not only at the
    gate on screen W4. A gate that is only asked at the door is a gate that
    is only in the page, and the upload endpoint is reachable without ever
    loading the page.
    """

    author_name = serializers.CharField(max_length=80, trim_whitespace=False, allow_blank=True)
    album = serializers.ChoiceField(choices=Album.choices, default=Album.PARTY_DAY)
    caption = serializers.CharField(max_length=160, required=False, allow_blank=True)
    photo = serializers.ImageField(write_only=True)

    @property
    def by_admin(self) -> bool:
        return bool(self.context.get("by_admin"))

    def validate(self, attrs):
        name = " ".join((attrs.get("author_name") or "").split())
        if not name:
            raise serializers.ValidationError(
                {"author_name": ["Type your name."], "code": "name_missing"}
            )

        guest = Guest.find(name)
        if guest is None and not self.by_admin:
            raise serializers.ValidationError(
                {
                    "author_name": ["We could not find that name on the guest list."],
                    "code": "name_not_found",
                }
            )

        # An admin putting the family's own photographs in is not a guest and
        # is not on the guest list. They still give a name, because the
        # gallery shows who a photograph came from and "the admin" is not an
        # answer anybody wants to read under a picture.
        attrs["author_name"] = guest.name if guest else name
        attrs["guest"] = guest
        try:
            attrs["processed"] = process(attrs["photo"])
        except BadPhoto as refusal:
            raise serializers.ValidationError(
                {"photo": ["That file cannot be used as a photo."], "code": str(refusal)}
            ) from None
        return attrs

    def create(self, validated):
        processed = validated["processed"]
        guest: Guest | None = validated["guest"]
        photo = GalleryPhoto(
            author_name=validated["author_name"],
            album=validated["album"],
            caption=validated.get("caption", ""),
            guest=guest,
            width=processed.width,
            height=processed.height,
            # An admin is the person who would approve it, so asking them to
            # approve their own upload is a step that decides nothing.
            status=Status.APPROVED if self.by_admin else Status.WAITING,
        )
        photo.original.save(processed.original.name, processed.original, save=False)
        photo.photo.save(processed.display.name, processed.display, save=False)
        photo.thumbnail.save(processed.thumb.name, processed.thumb, save=False)
        photo.save()

        # The dashboard's "uploads" column counts what a guest sent, not what
        # was approved: an admin looking at the list wants to know who has
        # been handing photos in. An admin's own uploads are not a guest's, so
        # there is nothing to count against.
        if guest is not None:
            Guest.objects.filter(pk=guest.pk).update(upload_count=guest.upload_count + 1)
        return photo
