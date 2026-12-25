from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _
from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from store.manage_views import OwnerView

from . import staff
from .access import Role, current_shop, shops_for, work_on
from .serializers import InviteSerializer, RoleSerializer


def read(serializer_class, request):
    serializer = serializer_class(data=request.data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


class ShopsView(APIView):
    """Every shop the signed-in person runs or works for, and switching between them."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        current, _role = current_shop(request)
        return Response(
            [
                {
                    "id": shop.pk,
                    "name": shop.name,
                    "slug": shop.slug,
                    "role": role,
                    "role_label": role.label,
                    "current": shop == current,
                }
                for shop, role in shops_for(request.user)
            ]
        )

    def post(self, request):
        chosen = str(request.data.get("shop", ""))
        for shop, _role in shops_for(request.user):
            if str(shop.pk) == chosen:
                work_on(request, shop)
                return self.get(request)
        raise NotFound(_("You don't work in this shop."))


def member_data(member):
    return {
        "id": member.pk,
        "email": member.user.email,
        "name": member.user.display_name,
        "role": member.role,
        "since": member.created_at,
    }


def invitation_data(invitation):
    return {
        "id": invitation.pk,
        "email": invitation.email,
        "role": invitation.role,
        "sent_at": invitation.sent_at,
    }


class StaffView(OwnerView):
    def get_throttles(self):
        self.throttle_scope = "invite"
        return [ScopedRateThrottle()] if self.request.method == "POST" else []

    def get(self, request):
        return Response(
            {
                "members": [member_data(m) for m in self.shop.staff.select_related("user")],
                "invitations": [invitation_data(i) for i in self.shop.invitations.all()],
            }
        )

    def post(self, request):
        data = read(InviteSerializer, request)
        invitation = staff.invite(self.shop, data["email"], data["role"])
        return Response(invitation_data(invitation), status=201)


class StaffMemberView(OwnerView):
    def patch(self, request, pk):
        member = get_object_or_404(self.shop.staff, pk=pk)
        member.role = read(RoleSerializer, request)["role"]
        member.save(update_fields=["role"])
        return Response(member_data(member))

    def delete(self, request, pk):
        get_object_or_404(self.shop.staff, pk=pk).delete()
        return Response(status=204)


class WithdrawInvitationView(OwnerView):
    def delete(self, request, pk):
        get_object_or_404(self.shop.invitations, pk=pk).delete()
        return Response(status=204)


class InvitationView(APIView):
    """What a link is for, before signing in."""

    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "lookup"

    def post(self, request):
        invitation = staff.find_invitation(request.data.get("token", ""))
        return Response(
            {
                "shop": invitation.shop.name,
                "email": invitation.email,
                "role": invitation.role,
                "role_label": Role(invitation.role).label,
            }
        )


class AcceptInvitationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        member = staff.accept(request.data.get("token", ""), request.user)
        work_on(request, member.shop)
        return Response({"shop": member.shop.name, "role": member.role})
