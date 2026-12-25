"""Inviting people to help run a shop."""

from django.conf import settings
from django.core import signing
from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from store.emails import quietly
from store.models import Shop

from .emails import send_invitation
from .models import Invitation, StaffMember

SALT = "staff-invitation"
LINK_SECONDS = 7 * 24 * 60 * 60  # The email says so too.
MOST_STAFF = 50


@transaction.atomic
def invite(shop, email, role):
    """Inviting someone again sends a new link, with the role chosen last."""
    Shop.objects.select_for_update().get(pk=shop.pk)
    if email == shop.owner.email or shop.staff.filter(user__email=email).exists():
        raise ValidationError({"email": _("This person already works in your shop.")})
    others = shop.invitations.exclude(email=email).count()
    if shop.staff.count() + others >= MOST_STAFF:
        raise ValidationError(
            {"detail": _("A shop can have up to %(limit)s people.") % {"limit": MOST_STAFF}}
        )
    invitation, _created = Invitation.objects.update_or_create(
        shop=shop, email=email, defaults={"role": role, "sent_at": timezone.now()}
    )
    # After a "#", so the token never reaches server logs.
    link = f"{settings.FRONTEND_URL}/invitation#{signing.dumps(invitation.pk, salt=SALT)}"
    transaction.on_commit(lambda: quietly(send_invitation, (invitation, link)))
    return invitation


def find_invitation(token):
    try:
        pk = signing.loads(str(token), salt=SALT, max_age=LINK_SECONDS)
    except signing.BadSignature:
        pk = None
    invitation = Invitation.objects.select_related("shop").filter(pk=pk).first()
    if invitation is None:
        raise NotFound(_("This invitation has expired or was already used. Ask for a new one."))
    return invitation


@transaction.atomic
def accept(token, user):
    """The person must have an account with the address that was invited, so a
    forwarded email doesn't let anyone else in."""
    pk = find_invitation(token).pk
    invitation = Invitation.objects.select_for_update().filter(pk=pk).first()
    if invitation is None:  # A second click, right after the first.
        raise NotFound(_("This invitation has expired or was already used. Ask for a new one."))
    if user.email != invitation.email:
        raise PermissionDenied(
            _("This invitation is for %(email)s. Sign in with that address to accept it.")
            % {"email": invitation.email}
        )
    member, _created = StaffMember.objects.update_or_create(
        shop=invitation.shop, user=user, defaults={"role": invitation.role}
    )
    user.confirm_email()  # The invitation was sent there.
    invitation.delete()
    return member
