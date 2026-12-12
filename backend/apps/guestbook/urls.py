"""
Guestbook, wishes and predictions. Three routers from one app, because the
three are one domain — things guests write — mounted at three paths because
they are three screens (SRS 8.1).
"""
from django.urls import path

from .views import (
    Guestbook,
    GuestbookDetail,
    Predictions,
    QuestionDetail,
    Questions,
    WishDetail,
    Wishes,
)

guestbook_urlpatterns = [
    path("", Guestbook.as_view(), name="guestbook"),
    path("<int:pk>/", GuestbookDetail.as_view(), name="guestbook-detail"),
]

wish_urlpatterns = [
    path("", Wishes.as_view(), name="wishes"),
    path("<int:pk>/", WishDetail.as_view(), name="wish-detail"),
]

prediction_urlpatterns = [
    path("", Predictions.as_view(), name="predictions"),
    path("questions/", Questions.as_view(), name="prediction-questions"),
    path("questions/<int:pk>/", QuestionDetail.as_view(), name="prediction-question-detail"),
]
