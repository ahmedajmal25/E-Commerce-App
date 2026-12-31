"""The real client against a pretend service on this computer. Nothing goes online."""

import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest import mock

from django.conf import settings
from django.test import SimpleTestCase, override_settings

from descriptions import ai, writer

KEY = "not-a-real-key-123"


def completion(content='{"status": "ok", "text": "Hello"}', finish_reason="stop"):
    return {
        "id": "1", "object": "chat.completion", "created": 1, "model": "m",
        "choices": [{"index": 0, "finish_reason": finish_reason, "message": {"role": "assistant", "content": content}}],
        "usage": {"prompt_tokens": 11, "completion_tokens": 7, "total_tokens": 18},
    }  # fmt: skip


class Service(BaseHTTPRequestHandler):
    def do_POST(self):
        headers = {name.lower(): value for name, value in self.headers.items()}
        self.server.seen.append((self.path, headers, json.loads(self.rfile.read(int(headers["content-length"])))))
        status, headers, body = self.server.answers.pop(0)
        if status == "silent":
            self.server.stop.wait(5)
            return
        data = body.encode() if isinstance(body, str) else json.dumps(body).encode()
        self.send_response(status)
        for name, value in {"Content-Type": "application/json", "Content-Length": len(data), **headers}.items():
            self.send_header(name, str(value))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass


class ServiceTests(SimpleTestCase):
    def setUp(self):
        self.server = HTTPServer(("127.0.0.1", 0), Service)
        self.server.seen, self.server.stop = [], threading.Event()
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.addCleanup(self.server.stop.set)
        self.enterContext(
            override_settings(AI_API_KEY=KEY, AI_BASE_URL=f"http://127.0.0.1:{self.server.server_port}/v1", AI_TIMEOUT=5)
        )
        self.sleep = self.enterContext(mock.patch.object(ai.time, "sleep"))

    def ask(self, *answers, **options):
        self.server.answers = list(answers)
        return ai.ask("some-model", "Rules", {"name": "Tasse"}, "answer", writer.ANSWER, **options)

    def failure(self, *answers):
        with self.assertRaises(ai.AiError) as caught, self.assertLogs("descriptions.ai") as logs:
            self.ask(*answers)
        self.assertNotIn(KEY, str(caught.exception) + str(logs.output))
        return caught.exception

    def test_what_is_sent_and_read(self):
        reply = self.ask((200, {}, completion()))
        self.assertEqual(reply.data, {"status": "ok", "text": "Hello"})
        self.assertEqual((reply.input_tokens, reply.output_tokens, reply.requests), (11, 7, 1))
        path, headers, body = self.server.seen[0]
        self.assertEqual((path, headers["authorization"]), ("/v1/chat/completions", f"Bearer {KEY}"))
        self.assertEqual(body["model"], "some-model")
        self.assertEqual([m["role"] for m in body["messages"]], ["system", "user"])
        self.assertEqual(json.loads(body["messages"][1]["content"]), {"name": "Tasse"})
        self.assertIs(body["response_format"]["json_schema"]["strict"], True)
        self.assertEqual(body["reasoning_effort"], settings.AI_REASONING_EFFORT)

    def test_retry_after_is_respected(self):
        with self.assertLogs("descriptions.ai"):
            reply = self.ask((429, {"retry-after": "7"}, {}), (503, {}, {}), (200, {}, completion()))
        self.assertEqual(reply.requests, 3)
        self.assertEqual([call.args[0] for call in self.sleep.call_args_list], [7, 2])

    def test_temporary_problems(self):
        for status, kind in ((429, "busy"), (498, "busy"), (500, "unavailable"), (503, "unavailable")):
            with self.subTest(status):
                self.server.seen.clear()
                self.assertEqual(self.failure(*[(status, {}, {})] * 3).kind, kind)
                self.assertEqual(len(self.server.seen), 3)

    def test_other_problems_are_not_tried_again(self):
        quoting = {"error": {"message": f"Incorrect API key provided: {KEY}"}}
        for status, kind in ((400, "bad_answer"), (401, "set_up"), (404, "set_up"), (422, "bad_answer")):
            with self.subTest(status):
                self.server.seen.clear()
                self.assertEqual(self.failure((status, {}, quoting)).kind, kind)
                self.assertEqual(len(self.server.seen), 1)

    @override_settings(AI_TIMEOUT=0.2)
    def test_a_silent_service(self):
        with mock.patch.object(ai, "RETRIES", 0):
            error = self.failure(("silent", {}, ""))
        self.assertEqual((error.kind, error.temporary), ("unavailable", True))
        self.assertLess(error.seconds, 3)

    def test_nobody_listening(self):
        with override_settings(AI_BASE_URL="http://127.0.0.1:9/v1"):
            self.assertEqual(self.failure().kind, "unavailable")

    def test_useless_answers(self):
        for body in (
            completion("no JSON"), completion("[1]"), completion(None), completion('{"status": "o', "length"),
            {**completion(), "choices": []}, "not even JSON",
        ):  # fmt: skip
            with self.subTest(body):
                self.assertEqual(self.failure((200, {}, body)).kind, "bad_answer")

    def test_all_tries_together_have_a_time_limit(self):
        self.assertLess(ai.LONGEST_WAIT, 30)  # Next.js gives up on the API then.
        with self.assertLogs("descriptions.ai"), self.assertRaises(ai.AiError) as caught:
            self.ask((429, {"retry-after": "2"}, {}), patience=4)
        self.assertEqual(caught.exception.requests, 1)


class SafetyTests(SimpleTestCase):
    def test_tests_have_no_key_and_no_real_address(self):
        self.assertEqual(settings.AI_API_KEY, "")
        self.assertIn("127.0.0.1", settings.AI_BASE_URL)
        self.assertFalse(ai.is_on())
