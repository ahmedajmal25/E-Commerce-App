"""What the AI is told about a product, and what we accept as an answer.

These rules are used for shops and by the evals (evals.py) alike.
"""

import re
from functools import cache
from pathlib import Path
from string import Template

from django.conf import settings

from store.unit_price import content_text

from . import ai

PROMPTS = Path(__file__).parent / "prompts"
MIN_WORDS, MAX_WORDS = 20, 60
OK, NOT_ENOUGH = "ok", "not_enough_information"
IN_ENGLISH = {"en": "English", "de": "German", "fr": "French", "es": "Spanish"}

ANSWER = {
    "type": "object",
    "properties": {
        "status": {"type": "string", "enum": [OK, NOT_ENOUGH]},
        "text": {"type": "string"},
    },
    "required": ["status", "text"],
    "additionalProperties": False,
}

NUMBER = re.compile(r"\d+(?:[.,]\d+)*")
PRICE = re.compile(
    r"[€$£¥₹]|\b(?:eur|euros?|usd|dollars?|dólares|gbp|chf|francs?|cents?|centimes?|céntimos?)\b", re.I
)
MARKUP = re.compile(r"<[^>]*>|https?://|www\.|[*_#`]{2,}", re.I)
# Little words that are common in one of the four languages and rare in the others.
COMMON = {
    "en": "the and with for is this your it are that you to of or in on can from every when",
    "de": "der die das und mit für ist ein eine den im zum zur auch sich von oder wenn sie dem auf",
    "fr": "le les des et avec pour est une dans du au vous ce cette ou votre vos sur qui aux",
    "es": "el los las y con para es una del al en su tu este esta o que por se sus",
}
COMMON = {language: set(words.split()) for language, words in COMMON.items()}


@cache
def prompt(version):
    """A file in prompts/. Never change one that was used: add the next version, so
    that saved drafts and results still say what they were made with."""
    if not re.fullmatch(r"[a-z0-9-]+", version):
        raise ValueError(f"{version!r} isn't the name of a prompt.")
    return (PROMPTS / f"{version}.txt").read_text(encoding="utf-8").strip()


def facts_about(product):
    """All that ever leaves for the AI service. Nothing about customers or orders."""
    return clean_facts(
        name=product.name,
        category=product.category.name,
        option=product.option,
        pack_size=content_text(product.content_amount, product.content_unit),
    )


def clean_facts(**facts):
    return {key: " ".join(value.split()) for key, value in facts.items() if value.strip()}


def write(facts, language, version, **options):
    """(status, text, reply). Raises AiError, also for an answer without the right parts."""
    instructions = Template(prompt(version)).substitute(language=IN_ENGLISH[language])
    reply = ai.ask(
        settings.AI_WRITE_MODEL, instructions, facts, "product_description", ANSWER, **options
    )
    status, text = reply.data.get("status"), reply.data.get("text")
    if status not in {OK, NOT_ENOUGH} or not isinstance(text, str):
        raise_with(reply, "bad_answer")
    return status, " ".join(text.split()) if status == OK else "", reply


def raise_with(reply, kind):
    error = ai.AiError(kind)
    error.requests, error.seconds = reply.requests, reply.seconds
    error.reply = reply
    raise error


def check(text, facts, language):
    """{name of the check: whether the text passes it}"""
    source = " ".join(facts.values()).lower()
    known = {number(n) for n in NUMBER.findall(source)}
    return {
        "length": MIN_WORDS <= len(text.split()) <= MAX_WORDS,
        "language": looks_like(text, language),
        "no_price": all(word in source for word in PRICE.findall(text.lower())),
        "no_new_number": all(number(n) in known for n in NUMBER.findall(text)),
        "plain_text": not MARKUP.search(text),
    }


def number(text):
    return text.replace(",", ".")


def looks_like(text, language):
    """Counts little words. Good enough to notice an answer in the wrong language."""
    words = re.findall(r"[^\W\d_]+", text.lower())
    score = {code: sum(word in known for word in words) for code, known in COMMON.items()}
    return score[language] > 0 and score[language] == max(score.values())
