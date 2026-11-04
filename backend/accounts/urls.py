from django.urls import path

from accounts import views

urlpatterns = [
    path("microsoft/login/", views.MicrosoftLoginView.as_view()),
    path("microsoft/callback/", views.MicrosoftCallbackView.as_view()),
]
