"""Open to everyone: health, reports, and what search engines and Caddy ask."""

from urllib.parse import urlsplit

from django.conf import settings
from django.http import HttpResponse, JsonResponse
from django.utils.translation import gettext as _
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from store.formats import language
from store.models import Shop
from store.shop import find_shop

from .. import support
from ..health import database_works, jobs_status
from ..serializers import ReportSerializer

OWN_NAMES = {"www", "api"}


def health(request):
    """Can the platform serve its visitors? For uptime monitoring and Docker."""
    works = database_works()
    return JsonResponse({"status": "ok" if works else "down"}, status=200 if works else 503)


def jobs_health(request):
    """Separate, because late jobs are no reason to restart the API."""
    late = not database_works() or jobs_status()["late"]
    return JsonResponse({"status": "late" if late else "ok"}, status=503 if late else 200)


def domain_check(request):
    """Caddy asks this before it gets an HTTPS certificate for a new address."""
    domain = request.GET.get("domain", "").lower()
    root = urlsplit(settings.FRONTEND_URL).hostname
    name = domain.removesuffix(f".{root}")
    is_ours = domain == root or (
        name != domain and (name in OWN_NAMES or Shop.objects.filter(slug=name).exists())
    )
    return HttpResponse(status=200 if is_ours else 404)


class SitemapView(APIView):
    """The addresses that search engines should know. Only for published shops."""

    def get(self, request):
        shop = find_shop(request)
        if shop is None or not shop.is_open:
            raise NotFound
        products, groups = [], set()
        visible = shop.products.filter(is_active=True).order_by("pk")
        for product in visible.values("slug", "group", "updated_at"):
            if product["group"] not in groups:  # Options of one product count once.
                products.append({"slug": product["slug"], "updated_at": product["updated_at"]})
            if product["group"]:
                groups.add(product["group"])
        categories = shop.categories.filter(products__is_active=True).distinct()
        return Response(
            {
                "url": shop.url,
                "products": products,
                "categories": list(categories.values_list("slug", flat=True)),
            }
        )


class ReportView(APIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "report"

    def get(self, request):
        """The name of the shop, to show above the form."""
        shop = Shop.objects.filter(slug=request.query_params.get("shop", "")).first()
        if shop is None:
            raise NotFound(_("There is no shop at this address."))
        return Response({"name": shop.name, "slug": shop.slug, "url": shop.url})

    def get_throttles(self):
        return super().get_throttles() if self.request.method == "POST" else []

    def post(self, request):
        serializer = ReportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        support.report_shop(**serializer.validated_data, language=language())
        return Response(status=status.HTTP_204_NO_CONTENT)
