"""The API behind the platform admin at /admin. Django's own admin is separate."""

from django.conf import settings
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import NotFound
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from store.models import Shop

from .. import actions, support
from ..figures import overview, problems, real_orders, shop_figures
from ..health import jobs_status
from ..models import HelpRequest, LogEntry, ShopReport
from ..serializers import (
    DecisionSerializer,
    HelpDetailSerializer,
    HelpRequestSerializer,
    LogSerializer,
    MessageSerializer,
    ReportOutputSerializer,
    ShopRowSerializer,
    SuspendSerializer,
    SuspensionSerializer,
    TrialSerializer,
)


class StaffView(APIView):
    """Doesn't exist for anyone who isn't staff, or on a shop's own address."""

    def initial(self, request, *args, **kwargs):
        # Before anything else, so that no other error gives the address away.
        user = request._request.user
        if not (user.is_active and user.is_staff) or request.headers.get("X-Shop"):
            raise NotFound
        super().initial(request, *args, **kwargs)

    def given(self, serializer_class):
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def page(self, queryset, serializer_class):
        pages = PageNumberPagination()
        pages.page_size = 25
        rows = pages.paginate_queryset(queryset, self.request, view=self)
        return pages.get_paginated_response(serializer_class(rows, many=True).data)


class StatusView(StaffView):
    """What every admin page shows: who is signed in, and what is waiting."""

    def get(self, request):
        return Response(
            {
                "platform": settings.PLATFORM_NAME,
                "email": request.user.email,
                "waiting_questions": HelpRequest.objects.filter(status="waiting").count(),
                "open_reports": ShopReport.objects.filter(decided_at=None).count(),
                "jobs": jobs_status(),
            }
        )


class OverviewView(StaffView):
    def get(self, request):
        return Response(overview())


# --- Shops --------------------------------------------------------------------


class ShopsView(StaffView):
    def get(self, request):
        shops = Shop.objects.select_related("owner", "suspension").order_by("-created_at", "-pk")
        params = request.query_params
        if query := params.get("query", "").strip():
            shops = shops.filter(
                Q(name__icontains=query) | Q(slug__icontains=query) | Q(owner__email__icontains=query)
            )
        if params.get("plan") in Shop.Plan.values:
            shops = shops.filter(plan=params["plan"])
        if params.get("state") == "suspended":
            shops = shops.filter(suspension__isnull=False)
        elif params.get("state") in {"published", "unpublished"}:
            shops = shops.filter(
                suspension=None, is_published=params["state"] == "published"
            )
        return self.page(shops, ShopRowSerializer)


class ShopView(StaffView):
    def shop(self, pk):
        return get_object_or_404(Shop.objects.select_related("owner", "suspension"), pk=pk)

    def answer(self, pk):
        shop = self.shop(pk)
        suspension = getattr(shop, "suspension", None)
        orders = real_orders().filter(shop=shop)
        return Response(
            {
                **ShopRowSerializer(shop).data,
                "contact_email": shop.contact_email,
                "country": shop.country,
                "language": shop.language,
                "stripe_ready": shop.stripe_ready,
                "accepts_pay_on_delivery": shop.accepts_pay_on_delivery,
                "has_subscription": bool(shop.stripe_subscription_id),
                "suspension": SuspensionSerializer(suspension).data if suspension else None,
                "problems": problems(shop),
                "figures": shop_figures(shop),
                # No names or addresses: helping a shop doesn't need them.
                "latest_orders": list(
                    orders.values("number", "status", "total", "currency", "created_at")[:10]
                ),
                "questions": HelpRequestSerializer(shop.help_requests.all()[:10], many=True).data,
                "open_reports": shop.reports.filter(decided_at=None).count(),
                "log": LogSerializer(LogEntry.objects.filter(shop_id=shop.pk)[:50], many=True).data,
            }
        )

    def get(self, request, pk):
        return self.answer(pk)


class TrialView(ShopView):
    http_method_names = ["post"]

    def post(self, request, pk):
        actions.set_trial(request.user, self.shop(pk), **self.given(TrialSerializer))
        return self.answer(pk)


class ComplimentaryView(ShopView):
    http_method_names = ["post"]

    def post(self, request, pk):
        actions.make_complimentary(request.user, self.shop(pk))
        return self.answer(pk)


class SuspendView(ShopView):
    http_method_names = ["post"]

    def post(self, request, pk):
        actions.suspend(request.user, self.shop(pk), **self.given(SuspendSerializer))
        return self.answer(pk)


class ReopenView(ShopView):
    http_method_names = ["post"]

    def post(self, request, pk):
        actions.reopen(request.user, self.shop(pk))
        return self.answer(pk)


# --- Questions and reports ----------------------------------------------------


class QuestionsView(StaffView):
    def get(self, request):
        questions = HelpRequest.objects.select_related("shop")
        if request.query_params.get("status") in HelpRequest.Status.values:
            questions = questions.filter(status=request.query_params["status"])
        return self.page(questions, HelpRequestSerializer)


class QuestionView(StaffView):
    def question(self, pk):
        return get_object_or_404(HelpRequest.objects.select_related("shop__owner"), pk=pk)

    def get(self, request, pk):
        return Response(HelpDetailSerializer(self.question(pk)).data)

    def post(self, request, pk):
        support.answer(request.user, self.question(pk), self.given(MessageSerializer)["body"])
        return self.get(request, pk)


class CloseQuestionView(QuestionView):
    http_method_names = ["post"]

    def post(self, request, pk):
        support.close(request.user, self.question(pk))
        return self.get(request, pk)


class ReportsView(StaffView):
    def get(self, request):
        is_decided = request.query_params.get("status") == "decided"
        reports = ShopReport.objects.filter(decided_at__isnull=not is_decided)
        return self.page(reports.select_related("shop"), ReportOutputSerializer)


class DecideReportView(StaffView):
    def post(self, request, pk):
        report = get_object_or_404(ShopReport, pk=pk)
        support.decide(request.user, report, self.given(DecisionSerializer)["decision"])
        report.refresh_from_db()
        return Response(ReportOutputSerializer(report).data)


class LogView(StaffView):
    def get(self, request):
        return self.page(LogEntry.objects.all(), LogSerializer)
