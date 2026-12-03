from django.urls import include, path

from core.views import HealthView
from records.inbound import inbound_email

urlpatterns = [
    path("api/health/", HealthView.as_view()),
    path("api/inbound/email/<str:token>/", inbound_email),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("projects.urls")),
    path("api/projects/<uuid:project_id>/", include("records.urls")),
    path("api/projects/<uuid:project_id>/", include("assistant.urls")),
    path("api/projects/<uuid:project_id>/", include("contracts.urls")),
]
