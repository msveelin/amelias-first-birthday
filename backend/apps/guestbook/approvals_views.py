"""
Screen AD3's endpoints.

They live in the guestbook app for want of a better home — the queue spans
three apps and belongs to none of them — and the logic itself is in
`apps/approvals.py`, which is where the four kinds are described.

Admin only, in both directions. A list of things nobody has approved yet is
exactly what "nothing shows until you approve it" is about.
"""
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.approvals import counts, decide, queue
from apps.moderation import Status


class Approvals(APIView):
    """`/api/approvals/` — the queue, with `?kind=` and `?status=`."""

    def get(self, request):
        status = request.query_params.get("status", Status.WAITING)
        if status not in Status.values:
            status = Status.WAITING
        return Response(
            {
                "items": queue(status=status, only=request.query_params.get("kind", "")),
                "counts": counts(),
            }
        )


class ApprovalDecision(APIView):
    """`/api/approvals/<kind>/<id>/` — Approve or Reject."""

    def post(self, request, kind: str, pk: int):
        result = decide(kind, pk, request.data.get("decision", ""), by=request.user)
        return Response({**result, "counts": counts()})
