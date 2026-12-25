from unittest.mock import patch

from django.core import mail
from django.test import override_settings

from operations.models import HelpRequest, LogEntry, ShopReport

from .base import OperationsTestCase

REPORT = {
    "shop": "test", "kind": "scam", "explanation": "Paid, never delivered.", "name": "Zoe",
    "email": "zoe@example.test", "in_good_faith": True,
}  # fmt: skip


class HelpTests(OperationsTestCase):
    def ask(self, body="How do I add VAT?"):
        return self.send(self.owner, "manage/help", {"subject": "VAT", "body": body})

    def test_question_answer_and_back(self):
        question = self.ask().json()
        self.assertEqual((question["status"], len(question["messages"])), ("waiting", 1))
        self.assertEqual(mail.outbox[0].to, [self.boss.email])
        self.assertIn("How do I add VAT?", mail.outbox[0].body)
        self.assertEqual(self.staff.get("/api/admin/status").json()["waiting_questions"], 1)

        self.set_shop(language="fr")
        url = f"admin/help/{question['id']}"
        for _ in range(2):  # A double click.
            answered = self.send(self.staff, url, {"body": "Under Settings."}).json()
        self.assertEqual((answered["status"], len(answered["messages"])), ("answered", 2))
        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(mail.outbox[1].to, [self.user.email])
        self.assertIn("Under Settings.", mail.outbox[1].body)
        self.assertIn("Bonjour", mail.outbox[1].body)
        self.assertIn(">Répondre</span></a>", mail.outbox[1].alternatives[0][0])

        for _ in range(2):
            self.assertEqual(self.send(self.staff, f"{url}/close", {}).json()["status"], "closed")
        actions = [entry.action for entry in LogEntry.objects.all()]
        self.assertEqual(actions, ["help_closed", "help_answered"])

        again = self.send(self.owner, f"manage/help/{question['id']}", {"body": "Thanks, but..."})
        self.assertEqual(again.json()["status"], "waiting")
        self.assertEqual(len(mail.outbox), 3)

    def test_a_double_click_asks_once(self):
        self.assertEqual(self.ask().json()["id"], self.ask().json()["id"])
        self.assertEqual((HelpRequest.objects.count(), len(mail.outbox)), (1, 1))
        self.ask("Something else")
        self.assertEqual(HelpRequest.objects.count(), 2)

    def test_empty_questions(self):
        self.assertEqual(self.ask(" ").status_code, 400)

    @override_settings(SUPPORT_EMAIL="help@example.test")
    def test_support_address(self):
        question = self.ask().json()
        self.assertEqual(mail.outbox[0].to, ["help@example.test"])
        self.send(self.staff, f"admin/help/{question['id']}", {"body": "Hi"})
        self.assertEqual(mail.outbox[1].reply_to, ["help@example.test"])

    def test_a_mail_problem_does_not_lose_the_question(self):
        with patch("store.emails.EmailMultiAlternatives.send", side_effect=OSError), self.assertLogs(level="ERROR"):
            self.assertEqual(self.ask().status_code, 201)
        self.assertEqual(HelpRequest.objects.count(), 1)

    def test_the_owner_can_ask_while_suspended(self):
        self.act("suspend", {"ground": "terms", "reason": "x"})
        self.assertEqual(self.ask().status_code, 201)


class ReportTests(OperationsTestCase):
    def report(self, client=None, **changes):
        return self.send(client or self.new_client(""), "report", {**REPORT, **changes})

    def test_from_report_to_decision(self):
        for _ in range(2):
            self.assertEqual(self.report().status_code, 204)
        report = ShopReport.objects.get()
        self.assertCountEqual([m.to[0] for m in mail.outbox], ["boss@example.test", "zoe@example.test"])
        self.assertNotIn("zoe@example.test", mail.outbox[0].body)
        self.assertNotIn(REPORT["explanation"], mail.outbox[1].body)
        self.assertEqual(self.staff.get("/api/admin/status").json()["open_reports"], 1)

        for _ in range(2):
            decided = self.send(self.staff, f"admin/reports/{report.pk}/decide", {"decision": "Closed it."})
        self.assertEqual(decided.json()["decision"], "Closed it.")
        self.assertEqual(len(mail.outbox), 3)
        self.assertIn("Closed it.", mail.outbox[2].body)
        self.assertEqual(LogEntry.objects.get().action, "report_decided")
        self.assertEqual(self.staff.get("/api/admin/reports").json()["count"], 0)
        self.assertEqual(self.staff.get("/api/admin/reports?status=decided").json()["count"], 1)

    def test_what_a_report_needs(self):
        for changes, field in [
            ({"email": ""}, "email"),
            ({"name": ""}, "name"),
            ({"in_good_faith": False}, "in_good_faith"),
            ({"explanation": ""}, "explanation"),
            ({"shop": "nowhere"}, "shop"),
            ({"kind": "boring"}, "kind"),
        ]:
            answer = self.report(**changes)
            self.assertEqual((answer.status_code, list(answer.json())), (400, [field]))

    def test_child_safety_can_be_reported_anonymously(self):
        self.assertEqual(self.report(kind="child_safety", name="", email="").status_code, 204)
        self.assertEqual(len(mail.outbox), 1)

    def test_answers_in_the_language_of_the_person(self):
        self.report(self.new_client("", HTTP_X_LANGUAGE="es"))
        self.assertIn("Gracias", mail.outbox[1].body)

    def test_flooding(self):
        for n in range(10):
            self.report(explanation=str(n))
        self.assertEqual(self.report(explanation="more").status_code, 429)
