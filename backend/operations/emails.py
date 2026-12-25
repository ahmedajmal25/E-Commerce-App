from email.utils import formataddr, parseaddr

from django.conf import settings
from django.core.mail import EmailMessage
from django.utils import translation
from django.utils.translation import gettext as _

from accounts.models import User
from store.emails import greeting, written_in


def send(to, subject, paragraphs):
    """From the platform. Answers go to SUPPORT_EMAIL if there is one."""
    name = settings.PLATFORM_NAME
    EmailMessage(
        subject=" ".join(subject.split()),
        body="\n\n".join([*filter(None, paragraphs), name]) + "\n",
        from_email=formataddr((name, parseaddr(settings.DEFAULT_FROM_EMAIL)[1])),
        to=to,
        reply_to=[settings.SUPPORT_EMAIL] if settings.SUPPORT_EMAIL else None,
    ).send()


def tell_staff(subject, paragraphs):
    staff = User.objects.filter(is_staff=True, is_active=True).values_list("email", flat=True)
    for address in [settings.SUPPORT_EMAIL] if settings.SUPPORT_EMAIL else staff:
        send([address], subject, paragraphs)


def owner_language(shop):
    return shop.language


# --- To the platform's staff ------------------------------------------------


def send_question_to_staff(message):
    question = message.request
    with translation.override(settings.LANGUAGE_CODE):
        tell_staff(
            _("Question from %(shop)s: %(subject)s")
            % {"shop": question.shop.name, "subject": question.subject},
            [message.body, f"{settings.FRONTEND_URL}/admin/help/{question.pk}"],
        )


def send_report_to_staff(report):
    with translation.override(settings.LANGUAGE_CODE):
        tell_staff(
            _("%(shop)s was reported") % {"shop": report.shop.name},
            [report.explanation, f"{settings.FRONTEND_URL}/admin/reports"],
        )


# --- To shop owners ---------------------------------------------------------


@written_in(lambda message: message.request.shop.language)
def send_answer(message):
    question = message.request
    if question.shop.owner:
        send(
            [question.shop.owner.email],
            _("Answer to your question: %(subject)s") % {"subject": question.subject},
            [
                greeting(question.shop.owner.display_name),
                message.body,
                _("Write back in your dashboard: %(link)s")
                % {"link": f"{settings.FRONTEND_URL}/dashboard/help/{question.pk}"},
            ],
        )


@written_in(lambda suspension: suspension.shop.language)
def send_suspended(suspension):
    """Says what EU law asks for: what happened, why, who decided and what to do."""
    shop = suspension.shop
    if shop.owner:
        send(
            [shop.owner.email],
            _("%(shop)s has been suspended") % {"shop": shop.name},
            [
                greeting(shop.owner.display_name),
                _("We have suspended %(shop)s. Visitors can't open it, and it takes no orders. "
                  "You can still use your dashboard and send orders you already have.")
                % {"shop": shop.name},
                f"{suspension.get_ground_display()}:\n{suspension.reason}",
                _("A person made this decision, not a program."),
                _("If you disagree, or have fixed the problem, tell us here: %(link)s")
                % {"link": f"{settings.FRONTEND_URL}/dashboard/help"},
                _("You can also take the decision to court."),
            ],
        )


@written_in(owner_language)
def send_reopened(shop):
    if shop.owner:
        send(
            [shop.owner.email],
            _("%(shop)s is no longer suspended") % {"shop": shop.name},
            [
                greeting(shop.owner.display_name),
                _("We have lifted the suspension of %(shop)s.") % {"shop": shop.name},
                shop.url if shop.is_open else _("It isn't published yet. You can do that in your dashboard."),
            ],
        )


# --- To people who report a shop ----------------------------------------------


@written_in(lambda report: report.language)
def send_report_received(report):
    if report.email:
        send(
            [report.email],
            _("We have received your report"),
            [
                _("Thank you for telling us about %(shop)s. A person will look at your report, "
                  "and we'll email you what we decide.") % {"shop": report.shop.name},
                _("If you didn't report anything, you can ignore this email."),
            ],
        )


@written_in(lambda report: report.language)
def send_report_decided(report):
    if report.email:
        send(
            [report.email],
            _("Our decision about your report"),
            [
                _("We have looked at your report about %(shop)s.") % {"shop": report.shop.name},
                report.decision,
                _("A person made this decision, not a program."),
                _("If you disagree, you can report the shop again with more details, "
                  "or go to the authorities or a court."),
            ],
        )
