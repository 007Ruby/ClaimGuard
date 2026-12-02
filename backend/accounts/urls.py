from django.urls import path

from accounts import api, dev_sign_in, views

urlpatterns = [
    path("microsoft/login/", views.MicrosoftLoginView.as_view()),
    path("microsoft/callback/", views.MicrosoftCallbackView.as_view()),
    path("csrf/", api.CsrfView.as_view()),
    path("signup/", api.SignUpView.as_view()),
    path("login/", api.LoginView.as_view()),
    path("me/", api.CurrentUserView.as_view()),
    path("logout/", api.LogoutView.as_view()),
    path("dev-sign-in/", dev_sign_in.DevSignInView.as_view()),
]
