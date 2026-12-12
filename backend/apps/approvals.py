"""
The approval queue, screen AD3.

Four kinds of submission live in three apps, and the admin wants one list.
This module is the one place that knows all four, so that neither the
guestbook app nor the gallery app has to know the others exist — and so that
a fifth kind is one entry in `KINDS` rather than a fifth branch in a view.

A row in the queue is deliberately thin: what kind it is, who wrote it, a
line to read, and a thumbnail if there is one. The admin's decision needs
nothing else, and sending the whole object would mean four shapes on one
screen.

The photo hunt is **not** in here. Its photos are approved by the host, on
the host's own screen, during the game — with the TV beside them and the
guest standing there. Putting them in the dashboard queue as well would mean
two places that both claim to be where photos are approved.
"""
from dataclasses import dataclass
from typing import Callable

from rest_framework.exceptions import ValidationError

from apps.gallery.models import GalleryPhoto
from apps.guestbook.models import GuestbookEntry, Prediction, Wish
from apps.moderation import Status


@dataclass(frozen=True)
class Kind:
    """One sort of thing in the queue."""

    code: str
    model: type
    #: Turns a row into the one line the admin reads.
    line: Callable[[object], str]
    #: A thumbnail URL, where the submission is a picture.
    thumb: Callable[[object], str] = lambda row: ""


KINDS: dict[str, Kind] = {
    "guestbook": Kind("guestbook", GuestbookEntry, lambda row: row.message),
    "wish": Kind("wish", Wish, lambda row: row.message),
    "prediction": Kind(
        "prediction",
        Prediction,
        lambda row: f"{row.question.text_en} {row.answer}",
    ),
    "photo": Kind(
        "photo",
        GalleryPhoto,
        lambda row: row.caption or row.get_album_display(),
        lambda row: row.thumbnail.url if row.thumbnail else "",
    ),
}


def _rows(kind: Kind, status: str):
    rows = kind.model.objects.filter(status=status)
    if kind.code == "prediction":
        rows = rows.select_related("question")
    return rows


def queue(status: str = Status.WAITING, only: str = "") -> list[dict]:
    """
    Everything waiting, newest first, across every kind.

    Sorted in Python over four small tables rather than in SQL over a union:
    a party produces tens of these, not thousands, and a union of four
    different tables would be a query nobody could read in exchange for
    nothing anybody could measure.
    """
    wanted = [KINDS[only]] if only in KINDS else list(KINDS.values())
    items: list[tuple[object, dict]] = []
    for kind in wanted:
        for row in _rows(kind, status):
            items.append(
                (
                    row.created_at,
                    {
                        "kind": kind.code,
                        "id": row.pk,
                        "author_name": row.author_name,
                        "line": kind.line(row),
                        "thumbnail_url": kind.thumb(row),
                        "status": row.status,
                        "created_at": row.created_at,
                    },
                )
            )
    items.sort(key=lambda pair: pair[0], reverse=True)
    return [payload for _, payload in items]


def counts() -> dict[str, int]:
    """How many of each kind are waiting, for the pills and the sidebar."""
    tally = {code: kind.model.objects.filter(status=Status.WAITING).count() for code, kind in KINDS.items()}
    tally["all"] = sum(tally.values())
    return tally


def decide(kind_code: str, pk: int, decision: str, by=None) -> dict:
    """Approve or reject one row, whatever kind it is."""
    kind = KINDS.get(kind_code)
    if kind is None:
        raise ValidationError({"kind": ["Unknown kind."], "code": ["unknown_kind"]})
    if decision not in ("approve", "reject"):
        raise ValidationError({"decision": ["Approve or reject."], "code": ["unknown_decision"]})

    try:
        row = kind.model.objects.get(pk=pk)
    except kind.model.DoesNotExist:
        raise ValidationError({"detail": ["No such submission."], "code": ["not_found"]}) from None

    row.review(decision, by=by)
    return {"kind": kind_code, "id": row.pk, "status": row.status}
