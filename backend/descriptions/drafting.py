"""Writing one draft, from counting it to saving the answer.

The database is not locked while the AI works: `start` and `finish` are two short
transactions with the request in between.
"""

from django.conf import settings
from django.db import IntegrityError, transaction

from . import ai, limits, writer
from .models import DescriptionDraft

Status, Error = DescriptionDraft.Status, DescriptionDraft.Error


class AlreadyWriting(Exception):
    pass


def start(shop, product):
    """Raises AlreadyWriting or LimitReached; then nothing was counted."""
    DescriptionDraft.give_up_stuck(shop)
    try:
        with transaction.atomic():
            draft = DescriptionDraft.objects.create(
                shop=shop, product=product, language=shop.language,
                provider=ai.provider().name, model=settings.AI_WRITE_MODEL,
                prompt_version=settings.AI_PROMPT,
            )  # fmt: skip
            limits.take_draft(shop)
    except IntegrityError:  # The constraint "one_draft_written_at_a_time".
        raise AlreadyWriting from None
    return draft


def write_draft(draft):
    """(draft, seconds to wait before trying again or None). The draft is None if the
    product was deleted meanwhile."""

    made = 0

    def count(tries):
        nonlocal made
        if tries > 1:  # start() counted the first one.
            limits.take()
        made = tries

    retry_after = None
    facts = writer.facts_about(draft.product)
    try:
        status, text, reply = writer.write(
            facts, draft.language, draft.prompt_version, before_request=count
        )
        values = used(reply)
        if status == writer.NOT_ENOUGH:
            values["status"] = Status.NOT_ENOUGH
        elif all(writer.check(text, facts, draft.language).values()):
            values |= {"status": Status.READY, "text": text}
        else:
            values |= {"status": Status.FAILED, "error": Error.BAD_ANSWER}
    except ai.AiError as error:
        reply = getattr(error, "reply", None)
        values = used(reply) if reply else {
            "requests": error.requests, "duration_ms": round(error.seconds * 1000)
        }  # fmt: skip
        values |= {"status": Status.FAILED, "error": error.kind}
        retry_after = error.retry_after
    except limits.LimitReached:  # Before a retry.
        values = {"status": Status.FAILED, "error": Error.LIMIT, "requests": made}
    return finish(draft, values), retry_after


def used(reply):
    return {
        "requests": reply.requests,
        "input_tokens": reply.input_tokens,
        "output_tokens": reply.output_tokens,
        "duration_ms": round(reply.seconds * 1000),
    }


@transaction.atomic
def finish(draft, values):
    drafts = DescriptionDraft.objects
    # Not if it took so long that it was given up.
    if drafts.select_for_update().filter(pk=draft.pk, status=Status.WRITING).first():
        if values["status"] == Status.READY:  # Only now: a failed try leaves the old one.
            drafts.filter(product=draft.product_id, status=Status.READY).update(
                status=Status.REPLACED
            )
        drafts.filter(pk=draft.pk).update(**values)
    return drafts.select_related("product").filter(pk=draft.pk).first()
