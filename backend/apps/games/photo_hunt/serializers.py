"""
Photo hunt serializers.

As in the other games, a refusal carries a flat top-level `code` so the phone
can say it in the language on screen (NFR-15). The upload codes come straight
from `apps.gallery.images`, which is where the decision each one represents is
written down.
"""
from rest_framework import serializers

from apps.gallery.images import BadPhoto, process

from ..models import Team
from .models import HuntEntry, HuntMission


class MissionSerializer(serializers.ModelSerializer):
    """A mission, as a guest's phone and the admin's editor both see it."""

    class Meta:
        model = HuntMission
        fields = (
            "id",
            "title_en",
            "title_sw",
            "description_en",
            "description_sw",
            "points",
            "position",
            "active",
        )

    def validate_title_en(self, value: str) -> str:
        title = " ".join((value or "").split())
        if not title:
            raise serializers.ValidationError("A mission needs an English title.")
        clash = HuntMission.objects.filter(title_en__iexact=title)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("There is already a mission with that title.")
        return title


class EntrySerializer(serializers.ModelSerializer):
    """
    A submitted photograph, for the host's review grid.

    The photo's URL is in here, so this serializer is for an admin. What the
    TV and a guest's phone are allowed to see is assembled by
    `board_payload()` and `missions_for()` instead.
    """

    mission_title = serializers.CharField(source="mission.title_en", read_only=True)
    credited_to = serializers.CharField(read_only=True)
    photo_url = serializers.SerializerMethodField()
    thumbnail_url = serializers.SerializerMethodField()
    original_url = serializers.SerializerMethodField()

    class Meta:
        model = HuntEntry
        fields = (
            "id",
            "mission",
            "mission_title",
            "hunter_name",
            "team",
            "credited_to",
            "photo_url",
            "thumbnail_url",
            "original_url",
            "width",
            "height",
            "status",
            "points",
            "submitted_at",
            "reviewed_at",
        )
        read_only_fields = fields

    def get_photo_url(self, entry: HuntEntry) -> str:
        return entry.photo.url if entry.photo else ""

    def get_thumbnail_url(self, entry: HuntEntry) -> str:
        return entry.thumbnail.url if entry.thumbnail else entry.photo.url if entry.photo else ""

    def get_original_url(self, entry: HuntEntry) -> str:
        return entry.original.url if entry.original else self.get_photo_url(entry)


class SubmissionSerializer(serializers.Serializer):
    """
    A guest sending in a photograph. No sign-in: the name is typed.

    The file is processed here rather than in the view, so that a bad upload is
    refused with the same shape of answer as a missing name. Nothing is written
    to disk until every check has passed.
    """

    mission = serializers.PrimaryKeyRelatedField(queryset=HuntMission.objects.filter(active=True))
    hunter_name = serializers.CharField(max_length=80, trim_whitespace=False, allow_blank=True)
    team = serializers.PrimaryKeyRelatedField(
        queryset=Team.objects.all(), required=False, allow_null=True
    )
    photo = serializers.ImageField(write_only=True)

    def validate_hunter_name(self, value: str) -> str:
        """
        Normalise only. A blank name is refused in `validate()` below, where
        the refusal can carry the flat `code` the phone translates — a
        field-level error cannot.
        """
        return " ".join((value or "").split())

    def validate(self, attrs):
        if not attrs.get("hunter_name"):
            raise serializers.ValidationError(
                {"hunter_name": ["Type your name."], "code": "name_missing"}
            )
        try:
            attrs["processed"] = process(attrs["photo"])
        except BadPhoto as refusal:
            raise serializers.ValidationError(
                {"photo": ["That file cannot be used as a photo."], "code": str(refusal)}
            ) from None
        return attrs

    def create(self, validated):
        processed = validated["processed"]
        entry = HuntEntry(
            mission=validated["mission"],
            hunter_name=validated["hunter_name"],
            team=validated.get("team"),
            width=processed.width,
            height=processed.height,
        )
        # The two files are saved without a second write each: `save=False`
        # attaches them, and the single `entry.save()` below stores the row.
        entry.original.save(processed.original.name, processed.original, save=False)
        entry.photo.save(processed.display.name, processed.display, save=False)
        entry.thumbnail.save(processed.thumb.name, processed.thumb, save=False)
        entry.save()
        return entry


def missions_for(hunter_key: str, team_id: int | None) -> list[dict]:
    """
    The five rows of screen A6: every active mission, with my own state on it.

    "Mine" is the folded name, or the team when one is chosen — a guest who
    photographs something for Team Daisies should see it as done even if a
    team-mate was the one who sent it. That is the same grouping the
    leaderboard scores by, so the screen and the board cannot disagree about
    whether a mission is finished.
    """
    missions = list(HuntMission.objects.filter(active=True))
    mine = HuntEntry.objects.filter(mission__in=missions)
    mine = mine.filter(team_id=team_id) if team_id else mine.filter(hunter_key=hunter_key, team__isnull=True)

    # The newest submission per mission is the one whose status the guest is
    # waiting on; an older rejection is not news once they have tried again.
    latest: dict[int, HuntEntry] = {}
    for entry in mine.order_by("submitted_at"):
        latest[entry.mission_id] = entry

    rows = []
    for mission in missions:
        entry = latest.get(mission.pk)
        rows.append(
            {
                "mission": MissionSerializer(mission).data,
                "status": entry.status if entry else "todo",
                "points": entry.points if entry and entry.status == HuntEntry.Status.APPROVED else 0,
                "entry_id": entry.pk if entry else None,
                "thumbnail_url": (
                    entry.thumbnail.url if entry and entry.thumbnail else ""
                ),
            }
        )
    return rows


def board_payload(limit: int = 12) -> dict:
    """
    What the television shows, and what a guest's phone may read.

    Approved photographs only, newest first, because that is both the design's
    "latest approved photo" and the only set of photos anybody outside the
    host's laptop is allowed to see.
    """
    approved = (
        HuntEntry.objects.filter(status=HuntEntry.Status.APPROVED)
        .select_related("mission", "team")
        .order_by("-reviewed_at", "-submitted_at")[:limit]
    )
    return {
        "leaderboard": HuntEntry.leaderboard(),
        "photos": [
            {
                "id": entry.pk,
                "mission_title_en": entry.mission.title_en,
                "mission_title_sw": entry.mission.title_sw,
                "credited_to": entry.credited_to,
                "photo_url": entry.photo.url if entry.photo else "",
                "thumbnail_url": entry.thumbnail.url if entry.thumbnail else "",
                "width": entry.width,
                "height": entry.height,
            }
            for entry in approved
        ],
        "counts": HuntEntry.counts(),
        "missions_total": HuntMission.objects.filter(active=True).count(),
    }
