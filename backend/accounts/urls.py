from django.urls import path

from accounts import api, views

urlpatterns = [
    path("microsoft/login/", views.MicrosoftLoginView.as_view()),
    path("microsoft/callback/", views.MicrosoftCallbackView.as_view()),
    path("me/", api.CurrentUserView.as_view()),
    path("logout/", api.LogoutView.as_view()),
]
