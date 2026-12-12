"""
The memory timeline (FR-W5, screen W3).

Public to read, admin to write — the ordinary shape, because nothing here is
written by a guest. An unpublished memory is invisible to a guest entirely
rather than greyed out: the timeline is a keepsake, and a draft on it would
be a gap somebody has to explain.
"""
from rest_framework.generics import ListCreateAPIView, RetrieveUpdateDestroyAPIView
from rest_framework.response import Response

from apps.events.views import ReadPublicWriteAdmin

from .models import Memory
from .serializers import MemorySerializer


class Memories(ListCreateAPIView):
    serializer_class = MemorySerializer
    permission_classes = (ReadPublicWriteAdmin,)
    pagination_class = None  # a first year is a dozen moments, not a feed

    def get_queryset(self):
        memories = Memory.objects.all()
        if not self.request.user.is_authenticated:
            memories = memories.filter(published=True)
        return memories


class MemoryDetail(RetrieveUpdateDestroyAPIView):
    queryset = Memory.objects.all()
    serializer_class = MemorySerializer

    def destroy(self, request, *args, **kwargs):
        memory = self.get_object()
        memory.original.delete(save=False)
        memory.photo.delete(save=False)
        memory.thumbnail.delete(save=False)
        memory.delete()
        return Response(status=204)
