from unittest import mock

from django.test import override_settings

from business.tests.base import BusinessTestCase
from descriptions import ai

GOOD_TEXT = (
    "This red book belongs to the books in our shop. It is easy to hold and fits on the shelf "
    "with the others. Take it with you on a trip, or read it at home in the evening."
)


def ok(text=GOOD_TEXT):
    return {"status": "ok", "text": text}


class FakeProvider:
    """Gives the prepared answers one after the other, and the last one from then on.
    An answer is what the AI returns, an exception to raise, or a function to call."""

    name = "fake.test"

    def __init__(self, *answers):
        self.answers = list(answers) or [ok()]
        self.sent = []

    def send(self, model, instructions, data, name, schema, *, timeout):
        self.sent.append({"model": model, "instructions": instructions, "data": data, "timeout": timeout})
        answer = self.answers.pop(0) if len(self.answers) > 1 else self.answers[0]
        if callable(answer):
            answer = answer()
        if isinstance(answer, Exception):
            raise answer
        return ai.Reply(answer, input_tokens=300, output_tokens=120)


def use_provider(test, *answers):
    """Puts a FakeProvider in place of the real one, and skips the waiting."""
    fake = FakeProvider(*answers)
    test.enterContext(mock.patch.object(ai, "provider", return_value=fake))
    test.pauses = test.enterContext(mock.patch.object(ai.time, "sleep"))
    return fake


@override_settings(AI_API_KEY="not-a-real-key", AI_DRAFTS_PER_SHOP=10, AI_REQUESTS_PER_DAY=60)
class DescriptionsTestCase(BusinessTestCase):
    def use(self, *answers):
        return use_provider(self, *answers)

    def write(self, product=None, client=None):
        return self.post("descriptions", {"product": (product or self.product).pk}, client)

    def ready(self):
        """The id of a draft that can be decided on."""
        self.use()
        return self.write().json()["id"]

    def description(self):
        self.product.refresh_from_db()
        return self.product.description
