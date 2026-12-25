from django.urls import path

from . import views

urlpatterns = [
    path("me", views.MeView.as_view()),
    path("profile", views.ProfileView.as_view()),
    path("register", views.RegisterView.as_view()),
    path("login", views.LoginView.as_view()),
    path("password-reset", views.PasswordResetView.as_view()),
    path("password-reset/confirm", views.NewPasswordView.as_view()),
    path("email/send", views.SendConfirmationView.as_view()),
    path("email/confirm", views.ConfirmEmailView.as_view()),
    path("logout", views.LogoutView.as_view()),
]
