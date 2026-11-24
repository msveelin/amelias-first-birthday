from rest_framework import serializers

from .models import Guest, name_key


class GuestSerializer(serializers.ModelSerializer):
    gallery_opened = serializers.SerializerMethodField()

    class Meta:
        model = Guest
        fields = (
            "id",
            "name",
            "group",
            "note",
            "gallery_opened",
            "gallery_opened_at",
            "upload_count",
        )
        read_only_fields = ("gallery_opened_at", "upload_count")

    def get_gallery_opened(self, guest: Guest) -> bool:
        return guest.gallery_opened_at is not None

    def validate(self, attrs):
        """
        Catch a name clash before the database does, so the admin sees why.

        The unique column is the folded key, not the name, so a plain "must be
        unique" would be baffling: "Neema  Mushi" and "neema mushi" are the
        same guest. The reply carries a `code` and the name that clashed as
        well as an English sentence, so the dashboard can say it in the
        language on screen (NFR-15) while a plain API client still gets
        something readable. DRF wraps each value in a list, as it does for
        every field error, so readers take the first element.
        """
        if "name" in attrs:
            attrs["name"] = " ".join(attrs["name"].split())
            if not attrs["name"]:
                raise serializers.ValidationError({"name": ["A guest needs a name."]})

            clash = Guest.objects.filter(lookup_key=name_key(attrs["name"]))
            if self.instance is not None:
                clash = clash.exclude(pk=self.instance.pk)

            existing = clash.first()
            if existing is not None:
                raise serializers.ValidationError(
                    {
                        "name": [
                            f"{existing.name} is already on the list. Names have to "
                            "be different for the gallery to tell guests apart — add "
                            "a middle name or an initial."
                        ],
                        "code": "duplicate_name",
                        "clashes_with": existing.name,
                    }
                )
        return attrs
