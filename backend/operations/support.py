"""Questions from shops, and reports about them."""

from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from store.emails import quietly
from store.models import Shop

from . import emails
from .actions import log
from .models import HelpMessage, HelpRequest, LogEntry, ShopReport

Status, Action = HelpRequest.Status, LogEntry.Action
# The same text again within this time is a double click or a second try.
REPEAT = timedelta(minutes=10)


def lock(shop):
    Shop.objects.select_for_update().get(pk=shop.pk)


def recent():
    return timezone.now() - REPEAT


@transaction.atomic
def ask(shop, subject, body):
    lock(shop)
    same = shop.help_requests.filter(
        subject=subject, messages__body=body, created_at__gte=recent()
    ).first()
    if same:
        return same
    question = HelpRequest.objects.create(shop=shop, subject=subject)
    message = question.messages.create(from_staff=False, body=body)
    transaction.on_commit(lambda: quietly(emails.send_question_to_staff, message))
    return question


def add_message(question, body, from_staff):
    """Returns the new message, or None if it was just said already."""
    question = HelpRequest.objects.select_for_update().get(pk=question.pk)
    last = question.messages.last()
    if last and (last.from_staff, last.body) == (from_staff, body) and last.created_at >= recent():
        return None
    message = HelpMessage.objects.create(request=question, from_staff=from_staff, body=body)
    question.status = Status.ANSWERED if from_staff else Status.WAITING
    question.save()
    return message


@transaction.atomic
def write_back(question, body):
    """From the owner. It opens a closed question again."""
    if message := add_message(question, body, from_staff=False):
        transaction.on_commit(lambda: quietly(emails.send_question_to_staff, message))


@transaction.atomic
def answer(staff, question, body):
    if message := add_message(question, body, from_staff=True):
        log(staff, question.shop, Action.HELP_ANSWERED, question=question.pk)
        transaction.on_commit(lambda: quietly(emails.send_answer, message))


@transaction.atomic
def close(staff, question):
    question = HelpRequest.objects.select_for_update().get(pk=question.pk)
    if question.status != Status.CLOSED:
        question.status = Status.CLOSED
        question.save()
        log(staff, question.shop, Action.HELP_CLOSED, question=question.pk)


@transaction.atomic
def report_shop(shop, **details):
    lock(shop)
    if shop.reports.filter(
        email=details.get("email", ""), explanation=details["explanation"], created_at__gte=recent()
    ).exists():
        return
    report = ShopReport.objects.create(shop=shop, **details)
    transaction.on_commit(lambda: quietly(emails.send_report_to_staff, report))
    transaction.on_commit(lambda: quietly(emails.send_report_received, report))


@transaction.atomic
def decide(staff, report, decision):
    report = ShopReport.objects.select_for_update().get(pk=report.pk)
    if report.decided_at:
        return
    report.decision, report.decided_at = decision, timezone.now()
    report.save()
    log(staff, report.shop, Action.REPORT_DECIDED, report=report.pk, decision=decision)
    transaction.on_commit(lambda: quietly(emails.send_report_decided, report))
