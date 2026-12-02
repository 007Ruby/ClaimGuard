from django.urls import include, path

from core.views import HealthView

urlpatterns = [
    path("api/health/", HealthView.as_view()),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("projects.urls")),
    path("api/projects/<uuid:project_id>/", include("records.urls")),
    path("api/projects/<uuid:project_id>/", include("assistant.urls")),
    path("api/projects/<uuid:project_id>/", include("contracts.urls")),
]
