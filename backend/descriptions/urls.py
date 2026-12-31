from django.urls import path

from . import views

urlpatterns = [
    path("manage/descriptions", views.DraftsView.as_view()),
    path("manage/descriptions/<int:pk>", views.DraftView.as_view()),
    path("manage/descriptions/<int:pk>/approve", views.ApproveView.as_view()),
    path("manage/descriptions/<int:pk>/reject", views.RejectView.as_view()),
]
