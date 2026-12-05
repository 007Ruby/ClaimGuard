from django.urls import path

from reports import api

project_urlpatterns = [path("reports/", api.ProjectReportView.as_view())]

staff_urlpatterns = [
    path("reports/", api.StaffReportListView.as_view()),
    path("reports/<uuid:report_id>/", api.StaffReportDetailView.as_view()),
]
