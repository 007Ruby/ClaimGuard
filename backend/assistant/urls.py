from django.urls import path

from assistant import api

urlpatterns = [
    path("notes/", api.NoteListView.as_view()),
    path("notes/<uuid:note_id>/", api.NoteDetailView.as_view()),
]
