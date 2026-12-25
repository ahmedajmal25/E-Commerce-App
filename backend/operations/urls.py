from django.urls import path

from .views import owner, public, staff

urlpatterns = [
    path("health", public.health),
    path("health/jobs", public.jobs_health),
    path("domain-check", public.domain_check),
    path("sitemap", public.SitemapView.as_view()),
    path("report", public.ReportView.as_view()),
    # For shop owners.
    path("manage/help", owner.QuestionsView.as_view()),
    path("manage/help/<int:pk>", owner.QuestionView.as_view()),
    # For the platform's staff.
    path("admin/status", staff.StatusView.as_view()),
    path("admin/overview", staff.OverviewView.as_view()),
    path("admin/shops", staff.ShopsView.as_view()),
    path("admin/shops/<int:pk>", staff.ShopView.as_view()),
    path("admin/shops/<int:pk>/trial", staff.TrialView.as_view()),
    path("admin/shops/<int:pk>/complimentary", staff.ComplimentaryView.as_view()),
    path("admin/shops/<int:pk>/suspend", staff.SuspendView.as_view()),
    path("admin/shops/<int:pk>/reopen", staff.ReopenView.as_view()),
    path("admin/help", staff.QuestionsView.as_view()),
    path("admin/help/<int:pk>", staff.QuestionView.as_view()),
    path("admin/help/<int:pk>/close", staff.CloseQuestionView.as_view()),
    path("admin/reports", staff.ReportsView.as_view()),
    path("admin/reports/<int:pk>/decide", staff.DecideReportView.as_view()),
    path("admin/log", staff.LogView.as_view()),
]
