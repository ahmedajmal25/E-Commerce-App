import json
import shutil
import tempfile
from io import StringIO
from pathlib import Path
from unittest import mock

from django.core.management import CommandError, call_command
from django.test import SimpleTestCase, override_settings

from descriptions import ai, evals

from .base import GOOD_TEXT, ok, use_provider

SUPPORTED = {"unsupported_claims": []}
INVENTED = {"unsupported_claims": [{"quote": "easy to hold", "reason": "Not in the facts."}]}
NOT_ENOUGH = {"status": "not_enough_information", "text": ""}


def product(id, expect="ok", **extra):
    return {"id": id, "language": "en", "name": "Red book", "category": "Books", "expect": expect, **extra}


@override_settings(AI_API_KEY="not-a-real-key")
class EvalTests(SimpleTestCase):
    def setUp(self):
        self.folder = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.folder)
        shutil.copy(evals.FOLDER / "prices.json", self.folder)
        self.enterContext(mock.patch.object(evals, "FOLDER", self.folder))
        self.products(product("a"), product("b"))

    def products(self, *rows):
        (self.folder / "products.json").write_text(json.dumps(rows))

    def call(self, step, *replies):
        out = StringIO()
        with mock.patch("builtins.input", side_effect=replies) as self.input:
            call_command("eval_descriptions", step, "write-v1", stdout=out)
        return out.getvalue()

    def results(self):
        return json.loads((self.folder / "results" / "write-v1.json").read_text())["results"]

    def test_the_real_examples_are_valid(self):
        real = Path(__file__).resolve().parents[3] / "evals" / "descriptions" / "products.json"
        self.assertGreaterEqual(len(evals.load_products(real)), 5)

    def test_nothing_is_sent_without_a_yes(self):
        fake = use_provider(self)
        for reply in ("", "no", "y"):
            text = self.call("run", reply)
        self.assertIn("Cost at list price: about $0.00", text)
        self.assertIn("openai/gpt-oss-120b: 2 requests", text)
        self.assertEqual(fake.sent, [])
        self.assertFalse((self.folder / "results").exists())

    def test_an_unknown_price_is_not_guessed(self):
        use_provider(self)
        with override_settings(AI_WRITE_MODEL="something-new"):
            self.assertIn("unknown", self.call("run", "no"))

    def test_a_key_is_needed(self):
        with override_settings(AI_API_KEY=""), self.assertRaisesMessage(CommandError, "AI_API_KEY"):
            self.call("run", "yes")

    def test_a_run_with_marks_and_a_report(self):
        self.products(product("a"), product("b"), product("c", "not_enough_information"))
        fake = use_provider(self, ok(), SUPPORTED, ok(GOOD_TEXT + " Only €5."), INVENTED, NOT_ENOUGH)
        self.call("run", "yes")
        self.assertEqual([s["model"][-4:] for s in fake.sent], ["120b", "-20b", "120b", "-20b", "120b"])
        self.assertIsNone(self.results()["a"]["human"])
        marking = self.call("mark", "x", "b", "g")  # x is asked again.
        self.assertNotIn("Not in the facts.", marking)
        self.assertIn("nothing to mark", self.call("mark"))

        self.call("report")
        version = json.loads((self.folder / "report.json").read_text())["versions"][0]
        self.assertEqual((version["products"], version["of"]), (3, 3))
        self.assertEqual(version["checks"]["status"], [3, 3])
        self.assertEqual(version["checks"]["no_price"], [1, 2])
        self.assertEqual(version["checks"]["model_check"], [1, 2])
        self.assertEqual(
            version["agreement"], {"same": 0, "marked": 2, "model_missed": 1, "false_alarms": 1}
        )
        self.assertAlmostEqual(version["cost_usd"], 3 * (300 * 0.33 + 120 * 0.71) / 1e6 + 2 * (300 * 0.17 + 120 * 0.36) / 1e6, 6)
        self.assertEqual([f["product"]["id"] for f in version["failed"]], ["a", "b"])
        self.assertIn("no_price, no_new_number, model_check", (self.folder / "report.md").read_text())

    def test_a_run_goes_on_where_it_stopped(self):
        use_provider(self, ok(), SUPPORTED, ok(), ai.AiError("busy", retry_after=3000))
        with self.assertRaisesMessage(CommandError, "asks to wait 3000 seconds"):
            self.call("run", "yes")
        self.assertIsNone(self.results()["b"]["model_check"])
        fake = use_provider(self, INVENTED)
        self.assertIn("120b: 0 requests", self.call("run", "yes"))
        self.assertEqual(len(fake.sent), 1)  # Only the check that was missing.
        self.assertIn("done already", self.call("run"))
        self.input.assert_not_called()

    def test_a_changed_product_is_tested_again(self):
        use_provider(self, ok(), SUPPORTED, ok(), SUPPORTED)
        self.call("run", "yes")
        self.products(product("a"), product("b", option="Large"))
        self.assertIn("1 of 2 products are left", self.call("run", "no"))
        self.call("report")
        self.assertEqual(json.loads((self.folder / "report.json").read_text())["versions"][0]["products"], 1)

    def test_results_of_different_models_are_not_mixed(self):
        use_provider(self, ok(), SUPPORTED, ok(), SUPPORTED)
        self.call("run", "yes")
        with override_settings(AI_WRITE_MODEL="another"), self.assertRaisesMessage(CommandError, "write_model"):
            self.call("run", "yes")

    def test_a_useless_answer_is_a_result_but_a_failed_request_is_not(self):
        use_provider(self, ai.AiError("bad_answer"), ai.AiError("set_up"))
        with self.assertRaises(CommandError):
            self.call("run", "yes")
        self.assertEqual({k: r["status"] for k, r in self.results().items()}, {"a": "bad_answer"})

    def test_a_made_up_quote_does_not_count(self):
        self.products(product("a"))
        use_provider(self, ok(), {"unsupported_claims": [{"quote": "made of gold", "reason": "?"}]})
        self.call("run", "yes")
        self.assertEqual(self.results()["a"]["model_check"]["error"], "quote_not_in_text")
        self.call("report")
        self.assertEqual(
            json.loads((self.folder / "report.json").read_text())["versions"][0]["checks"]["model_check"], [0, 0]
        )

    def test_requests_to_one_model_are_spread_out(self):
        use_provider(self, ok(), SUPPORTED, ok(), SUPPORTED)
        self.call("run", "yes")
        waits = [call.args[0] for call in self.pauses.call_args_list]
        self.assertEqual([round(w) for w in waits], [0, 0, 10, 10])

    def test_no_report_without_results(self):
        self.assertIn("no results yet", self.call("report"))
        self.assertEqual([p.name for p in self.folder.glob("report*")], [])

    def test_mistakes_in_the_file_are_explained(self):
        for row, message in (
            (product(""), "id is missing"), (product("a", "maybe"), "expect should be"),
            (product("a", colour="red"), "unknown field colour"), (product("a", language="it"), "language should be"),
            (product("a", option=3), "should be text"),
        ):  # fmt: skip
            with self.subTest(message), self.assertRaisesMessage(CommandError, message):
                self.products(row)
                self.call("run", "yes")
