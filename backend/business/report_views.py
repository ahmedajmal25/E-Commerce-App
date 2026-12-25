import csv
from datetime import date, timedelta

from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from store.formats import language
from store.manage_views import ExportView, OwnerView
from store.product_list import safe_cell

from . import reports
from .access import Role
from .times import shop_time

LONGEST = 3 * 366


def period(shop, params):
    """?from= and ?to= as dates, the last 30 days if left out."""
    with shop_time(shop):
        today = timezone.localdate()
    try:
        last = date.fromisoformat(params["to"]) if params.get("to") else today
        first = date.fromisoformat(params["from"]) if params.get("from") else last - timedelta(days=29)
        assert first.year >= 2000 and last.year <= 2100 and first <= last
    except (ValueError, AssertionError):
        raise ValidationError({"from": _("Choose a start and an end date.")})
    if (last - first).days >= LONGEST:
        raise ValidationError({"from": _("Choose at most three years.")})
    return first, last


def as_json(value):
    """Amounts as text, like everywhere else in the API."""
    if isinstance(value, dict):
        return {key: as_json(item) for key, item in value.items()}
    if isinstance(value, list):
        return [as_json(item) for item in value]
    return str(value) if type(value).__name__ == "Decimal" else value


class ReportView(OwnerView):
    open_to = Role.MANAGER

    def get(self, request):
        first, last = period(self.shop, request.query_params)
        return Response(as_json(reports.report(self.shop, first, last, language())))


class ReportExportView(ExportView):
    open_to = Role.MANAGER

    def get(self, request, section):
        if section not in reports.SECTIONS:
            raise NotFound
        first, last = period(self.shop, request.query_params)
        self.rows = reports.report(self.shop, first, last, language())[section]
        self.filename = f"{section}-{first}-{last}.csv"
        return super().get(request)

    def write(self, file):
        writer = csv.writer(file)
        if self.rows:
            writer.writerow(self.rows[0])
        for row in self.rows:
            writer.writerow(
                value if type(value).__name__ == "Decimal" else safe_cell(value) for value in row.values()
            )
