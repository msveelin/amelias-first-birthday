"""
Guestbook, wishes and predictions.

Every refusal carries a flat top-level `code`, as everywhere else, so the
phone can say it in the language on screen (NFR-15).

None of these ask who is writing beyond a typed name. There is no sign-in for
a guest anywhere in this app, and adding one here — to the three screens whose
whole purpose is that an auntie with a phone can leave a message in ten
seconds — would cost more than it protects. What protects them is that
nothing appears until an admin has read it.
"""
from rest_framework import serializers

from apps.guests.models import name_key
from apps.moderation import Status

from .models import GuestbookEntry, Prediction, PredictionQuestion, Wish


class AuthoredSerializer(serializers.ModelSerializer):
    """The name handling all three share."""

    author_name = serializers.CharField(max_length=80, trim_whitespace=False, allow_blank=True)

    def validate_author_name(self, value: str) -> str:
        """Normalise only; a blank name is refused in `validate` with a code."""
        return " ".join((value or "").split())

    def validate(self, attrs):
        if not attrs.get("author_name"):
            raise serializers.ValidationError(
                {"author_name": ["Type your name."], "code": "name_missing"}
            )
        return attrs


class GuestbookSerializer(AuthoredSerializer):
    #: Declared rather than inferred, for the same reason the name is: DRF
    #: trims a field of only spaces to empty and refuses it with "may not be
    #: blank", in English, with no code a phone could translate.
    message = serializers.CharField(max_length=600, trim_whitespace=False, allow_blank=True)

    class Meta:
        model = GuestbookEntry
        fields = ("id", "author_name", "message", "status", "created_at")
        read_only_fields = ("id", "status", "created_at")

    def validate(self, attrs):
        attrs = super().validate(attrs)
        message = (attrs.get("message") or "").strip()
        if not message:
            raise serializers.ValidationError(
                {"message": ["Write something for Amelia."], "code": "message_missing"}
            )
        attrs["message"] = message
        return attrs


class WishSerializer(AuthoredSerializer):
    message = serializers.CharField(max_length=160, trim_whitespace=False, allow_blank=True)

    class Meta:
        model = Wish
        fields = ("id", "author_name", "message", "status", "created_at")
        read_only_fields = ("id", "status", "created_at")

    def validate(self, attrs):
        attrs = super().validate(attrs)
        message = " ".join((attrs.get("message") or "").split())
        if not message:
            raise serializers.ValidationError(
                {"message": ["Write a wish."], "code": "message_missing"}
            )
        attrs["message"] = message
        return attrs


class QuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PredictionQuestion
        fields = (
            "id",
            "text_en",
            "text_sw",
            "placeholder_en",
            "placeholder_sw",
            "position",
            "active",
        )


class PredictionSerializer(serializers.ModelSerializer):
    """One answer, as the approval queue and the wall read it."""

    question_text = serializers.CharField(source="question.text_en", read_only=True)

    class Meta:
        model = Prediction
        fields = ("id", "question", "question_text", "author_name", "answer", "status", "created_at")
        read_only_fields = fields


class SealSerializer(serializers.Serializer):
    """
    "Seal my predictions" — every answer a guest filled in, in one request.

    Sent together because that is what the button says and because a guest on
    a phone at a party should not discover that three of their four answers
    arrived. Stored one row per answer all the same, so the admin can approve
    them one at a time.

    Blank answers are dropped rather than refused: the design's third and
    fourth questions are drawn empty, and somebody who answers two of four
    has still taken part.
    """

    author_name = serializers.CharField(max_length=80, trim_whitespace=False, allow_blank=True)
    answers = serializers.DictField(child=serializers.CharField(allow_blank=True, max_length=120))

    def validate(self, attrs):
        name = " ".join((attrs.get("author_name") or "").split())
        if not name:
            raise serializers.ValidationError(
                {"author_name": ["Type your name."], "code": "name_missing"}
            )
        attrs["author_name"] = name

        filled: dict[int, str] = {}
        for raw_id, raw_answer in (attrs.get("answers") or {}).items():
            answer = " ".join((raw_answer or "").split())
            if not answer:
                continue
            try:
                filled[int(raw_id)] = answer
            except (TypeError, ValueError):
                raise serializers.ValidationError(
                    {"answers": ["Unknown question."], "code": "unknown_question"}
                ) from None

        if not filled:
            raise serializers.ValidationError(
                {"answers": ["Answer at least one question."], "code": "nothing_answered"}
            )

        known = set(
            PredictionQuestion.objects.filter(
                pk__in=filled, active=True
            ).values_list("pk", flat=True)
        )
        if set(filled) - known:
            raise serializers.ValidationError(
                {"answers": ["Unknown question."], "code": "unknown_question"}
            )

        attrs["answers"] = filled
        return attrs

    def create(self, validated):
        name = validated["author_name"]
        key = name_key(name)
        saved = []
        for question_id, answer in validated["answers"].items():
            # A guest changing their mind replaces their own answer. The
            # unique constraint is what makes this the only possible reading
            # of a second submission.
            #
            # The status goes back to waiting on every change, including a
            # change to an answer that had already been approved. Otherwise
            # editing an approved prediction would be a way to put anything
            # on the wall without an admin ever seeing it.
            row, _ = Prediction.objects.update_or_create(
                question_id=question_id,
                author_key=key,
                defaults={"author_name": name, "answer": answer, "status": Status.WAITING},
            )
            saved.append(row)
        return saved
