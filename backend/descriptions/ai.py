"""The only module that talks to an AI service.

Everything else calls `ask()` and catches `AiError`. A provider has a `name` and
`send(...)`, which makes exactly one request. `OpenAICompatible` works with every
service that speaks OpenAI's chat completions, such as Groq and OpenAI; another
one needs a class like it, returned by `provider()`.
"""

import json
import logging
import time
from dataclasses import dataclass
from urllib.parse import urlsplit

from django.conf import settings

logger = logging.getLogger(__name__)

RETRIES = 2
PAUSES = [1, 2]  # Seconds, if the service doesn't say how long to wait.
# For all tries together. Next.js gives up on the API after 30 seconds.
LONGEST_WAIT = 25
SHORTEST_TRY = 3  # Not worth starting with less time left.
MAX_OUTPUT_TOKENS = 1024  # Includes what the model thinks before it answers.
TEMPORARY = {408, 409, 429, 498}  # And everything from 500. 498 is Groq being full.


class AiError(Exception):
    """`kind` is one of DescriptionDraft.Error. Never holds the service's own message,
    which can quote the key."""

    def __init__(self, kind, *, temporary=False, retry_after=None, status=None):
        self.kind, self.temporary = kind, temporary
        self.retry_after, self.status = retry_after, status
        self.requests, self.seconds = 0, 0.0
        super().__init__(f"{kind} ({status})" if status else kind)


@dataclass
class Reply:
    data: dict
    input_tokens: int = 0
    output_tokens: int = 0
    requests: int = 1
    seconds: float = 0.0


def is_on():
    return bool(settings.AI_API_KEY)


def provider():
    return OpenAICompatible()


def ask(model, instructions, data, name, schema, *, before_request=None, patience=LONGEST_WAIT):
    """The answer to `instructions` about `data`, as JSON that follows `schema`.

    Only temporary problems are tried again, at most twice, after as long as the
    service asks for. `before_request` runs before every try and may raise.
    """
    service = provider()
    start = time.monotonic()
    for tries in range(1, RETRIES + 2):
        remaining = patience - (time.monotonic() - start)
        try:
            if before_request:
                before_request(tries)
            reply = service.send(
                model, instructions, json.dumps(data, ensure_ascii=False), name, schema,
                timeout=min(settings.AI_TIMEOUT, remaining),
            )  # fmt: skip
        except AiError as error:
            error.requests, error.seconds = tries, time.monotonic() - start
            logger.warning("AI request failed: %s, try %s", error, tries)
            pause = error.retry_after
            if pause is None and tries <= RETRIES:
                pause = PAUSES[tries - 1]
            if not error.temporary or tries > RETRIES or patience - error.seconds - pause < SHORTEST_TRY:
                raise
            time.sleep(pause)
        else:
            reply.requests, reply.seconds = tries, time.monotonic() - start
            return reply


class OpenAICompatible:
    @property
    def name(self):
        return urlsplit(settings.AI_BASE_URL).hostname or ""

    def send(self, model, instructions, data, name, schema, *, timeout):
        import openai  # Slow to load, and most processes never need it.

        options = {}
        if settings.AI_REASONING_EFFORT:
            options["reasoning_effort"] = settings.AI_REASONING_EFFORT
        try:
            with openai.OpenAI(
                api_key=settings.AI_API_KEY, base_url=settings.AI_BASE_URL,
                timeout=timeout, max_retries=0,  # ask() does that, and counts them.
            ) as client:  # fmt: skip
                answer = client.chat.completions.create(
                    model=model,
                    messages=[
                        {"role": "system", "content": instructions},
                        {"role": "user", "content": data},
                    ],
                    response_format={
                        "type": "json_schema",
                        "json_schema": {"name": name, "strict": True, "schema": schema},
                    },
                    max_completion_tokens=MAX_OUTPUT_TOKENS,
                    **options,
                )
        # `from None`: the original message can quote the key.
        except openai.APIStatusError as error:
            raise problem(error.status_code, error.response.headers) from None
        except openai.APIConnectionError:  # Includes timeouts.
            raise AiError("unavailable", temporary=True) from None
        except (openai.OpenAIError, ValueError):  # Not even JSON.
            raise AiError("bad_answer") from None

        choice = answer.choices[0] if answer.choices else None
        if not choice or choice.finish_reason != "stop":  # Cut off, or refused.
            raise AiError("bad_answer")
        try:
            result = json.loads(choice.message.content or "")
        except ValueError:
            raise AiError("bad_answer") from None
        if not isinstance(result, dict):
            raise AiError("bad_answer")
        usage = answer.usage
        return Reply(
            result,
            usage.prompt_tokens if usage else 0,
            usage.completion_tokens if usage else 0,
        )


def problem(status, headers):
    if status in TEMPORARY or status >= 500:
        kind = "busy" if status in {429, 498} else "unavailable"
        return AiError(kind, temporary=True, retry_after=seconds(headers.get("retry-after")), status=status)
    # 400 and 422 are also what a model gets for an answer that isn't valid JSON.
    return AiError("bad_answer" if status in {400, 422} else "set_up", status=status)


def seconds(value):
    try:
        return max(0.0, float(value))
    except (TypeError, ValueError):
        return None
