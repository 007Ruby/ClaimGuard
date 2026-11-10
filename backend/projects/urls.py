from django.urls import path

from projects import api

urlpatterns = [
    path("company-users/", api.CompanyUsersView.as_view()),
    path("projects/", api.ProjectListView.as_view()),
    path("projects/<uuid:project_id>/", api.ProjectDetailView.as_view()),
    path("projects/<uuid:project_id>/members/", api.MemberListView.as_view()),
    path("projects/<uuid:project_id>/members/<uuid:membership_id>/", api.MemberDetailView.as_view()),
]
