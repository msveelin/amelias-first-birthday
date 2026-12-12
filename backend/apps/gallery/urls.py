"""Gallery routes, mounted at `/api/gallery/` (SRS 8.1)."""
from django.urls import path

from .views import OpenGallery, PhotoDetail, Photos

urlpatterns = [
    path("open/", OpenGallery.as_view(), name="gallery-open"),
    path("photos/", Photos.as_view(), name="gallery-photos"),
    path("photos/<int:pk>/", PhotoDetail.as_view(), name="gallery-photo-detail"),
]
