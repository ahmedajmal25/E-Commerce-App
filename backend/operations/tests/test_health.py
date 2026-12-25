import json
import logging
import sys
from datetime import timedelta
from unittest.mock import patch

from django.core.management import call_command
from django.db import DatabaseError
from django.test import RequestFactory, override_settings
from django.utils import timezone

from operations.logs import JsonFormatter
from operations.models import JobRun
from store.models import Category

from .base import OperationsTestCase


class HealthTests(OperationsTestCase):
    def test_database(self):
        self.assertEqual(self.new_client("").get("/api/health").json(), {"status": "ok"})
        with patch("operations.health.connection.cursor", side_effect=DatabaseError):
            self.assertEqual(self.new_client("").get("/api/health").status_code, 503)

    def jobs(self):
        self.assertEqual(
            self.new_client("").get("/api/health/jobs").status_code == 503,
            self.staff.get("/api/admin/status").json()["jobs"]["late"],
        )
        return self.staff.get("/api/admin/status").json()["jobs"]

    def test_jobs(self):
        self.assertTrue(self.jobs()["late"])  # They have never run.
        call_command("run_jobs")
        self.assertFalse(self.jobs()["late"])

        JobRun.objects.update(finished_at=timezone.now() - timedelta(hours=1))
        with patch("store.jobs.run_all", side_effect=KeyError("ada@example.test")):
            self.assertRaises(KeyError, call_command, "run_jobs")
        status = self.jobs()
        self.assertEqual((status["late"], status["last_error"]), (True, "KeyError"))

        JobRun.objects.update(started_at=timezone.now() - timedelta(days=8))
        call_command("run_jobs")
        self.assertEqual(JobRun.objects.count(), 1)


class LogTests(OperationsTestCase):
    def test_no_personal_data(self):
        try:
            try:
                raise ValueError("row contains Ada Shopper, ada@example.test")
            except ValueError as error:
                raise KeyError("Main Street") from error
        except KeyError:
            info = sys.exc_info()
        record = logging.LogRecord("x", logging.ERROR, "", 1, "Failed for %s", ("ada@example.test",), info)
        record.request = RequestFactory().get("/api/orders?email=ada@example.test", HTTP_X_SHOP="demo")
        record.status_code = 500
        line = JsonFormatter().format(record)
        entry = json.loads(line)
        self.assertEqual((entry["path"], entry["shop"], entry["status"]), ("/api/orders", "demo", 500))
        self.assertEqual([e["type"] for e in entry["error"]], ["builtins.KeyError", "builtins.ValueError"])
        self.assertIn("test_no_personal_data", entry["error"][0]["at"][0])
        for private in ["ada", "Ada", "Main Street"]:
            self.assertNotIn(private, line)


@override_settings(FRONTEND_URL="https://example.com")
class PublicTests(OperationsTestCase):
    def test_certificates_only_for_our_own_addresses(self):
        for domain, status in [
            ("example.com", 200), ("www.example.com", 200), ("api.example.com", 200),
            ("test.example.com", 200), ("TEST.example.com", 200), ("nobody.example.com", 404),
            ("test.evil.com", 404), ("a.test.example.com", 404), ("testexample.com", 404), ("", 404),
        ]:  # fmt: skip
            answer = self.client.get("/api/domain-check", {"domain": domain})
            self.assertEqual(answer.status_code, status, domain)

    def test_sitemap(self):
        self.make_product("Hidden", is_active=False)
        Category.objects.create(shop=self.shop, name="Empty")
        self.make_product("Shirt S", group="shirt", option="S")
        self.make_product("Shirt M", group="shirt", option="M")
        rival = self.make_shop("rival")
        data = self.client.get("/api/sitemap").json()
        self.assertEqual(data["url"], "https://test.example.com")
        self.assertEqual([p["slug"] for p in data["products"]], ["red-book", "shirt-s-s"])
        self.assertEqual(data["categories"], ["books"])
        self.assertEqual(self.new_client(rival.slug).get("/api/sitemap").json()["products"], [])

    def test_no_sitemap_for_closed_shops(self):
        self.assertEqual(self.new_client("").get("/api/sitemap").status_code, 404)
        self.act("suspend", {"ground": "terms", "reason": "x"})
        self.assertEqual(self.client.get("/api/sitemap").status_code, 404)
        self.act("reopen")
        self.set_shop(is_published=False)
        self.assertEqual(self.client.get("/api/sitemap").status_code, 404)
