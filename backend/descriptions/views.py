"""Drafts for the shop being managed. Nothing here reaches shoppers until it is approved."""

from django.db import transaction
from django.db.models import Exists, OuterRef, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.translation import gettext as _
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from business.access import Role
from store.manage_views import OwnerView

from . import ai, limits
from .drafting import AlreadyWriting, start, write_draft
from .models import DescriptionDraft
from .serializers import ApproveSerializer, DraftSerializer, EditSerializer, WriteSerializer

Status = DescriptionDraft.Status
MOST_AT_ONCE = 10  # Products the dashboard lets someone select. It asks for them one by one.
MOST_SHOWN = 100


def refuse(code, message, http_status, **extra):
    return Response({"detail": message, "code": code, **extra}, status=http_status)


class DraftsView(OwnerView):
    open_to = Role.MANAGER
    throttle_classes = [ScopedRateThrottle]

    def get_throttles(self):
        self.throttle_scope = "describe" if self.request.method == "POST" else None
        return super().get_throttles()

    def get(self, request):
        """What there is to decide on, and what went wrong with the last try."""
        DescriptionDraft.give_up_stuck(self.shop)
        newer = DescriptionDraft.objects.filter(product=OuterRef("product"), pk__gt=OuterRef("pk"))
        drafts = self.shop.description_drafts.filter(
            Q(status__in=[Status.READY, Status.WRITING])
            | Q(~Exists(newer), status__in=[Status.FAILED, Status.NOT_ENOUGH])
        ).select_related("product")
        return Response(
            {
                "enabled": ai.is_on(),
                "left_today": min(limits.left(self.shop), limits.left()),
                "most_at_once": MOST_AT_ONCE,
                "drafts": DraftSerializer(drafts[:MOST_SHOWN], many=True).data,
            }
        )

    def post(self, request):
        """Write one draft. It answers when that is done, which takes 25 seconds at most."""
        if not ai.is_on():
            raise NotFound
        serializer = WriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = get_object_or_404(
            self.shop.products.select_related("category"), pk=serializer.validated_data["product"]
        )
        try:
            draft = start(self.shop, product)
        except AlreadyWriting:
            return refuse(
                "already_writing",
                _("Another description for this shop is being written. Try again in a moment."),
                status.HTTP_409_CONFLICT,
            )
        except limits.LimitReached as limit:
            return refuse(
                "site_limit" if limit.whole_site else "shop_limit",
                _("ShopMind has reached its limit for AI descriptions today. Try again tomorrow.")
                if limit.whole_site
                else _("Your shop has used all its AI descriptions for today. Try again tomorrow."),
                status.HTTP_429_TOO_MANY_REQUESTS,
            )
        draft, retry_after = write_draft(draft)
        if draft is None:  # The product was deleted meanwhile.
            raise NotFound
        data = {**DraftSerializer(draft).data, "retry_after": retry_after}
        return Response(data, status=status.HTTP_201_CREATED)


class DraftView(OwnerView):
    open_to = {"PATCH": Role.MANAGER}

    @transaction.atomic
    def patch(self, request, pk):
        draft = open_draft(self.shop, pk)
        serializer = EditSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        text = serializer.validated_data["text"]
        draft.edited_text = "" if text == draft.text else text
        draft.save(update_fields=["edited_text"])
        return Response(DraftSerializer(draft).data)


class ApproveView(OwnerView):
    open_to = Role.MANAGER

    @transaction.atomic
    def post(self, request, pk):
        """Copies the text to the product. If the product has a description, `replacing`
        must repeat it, so nobody overwrites a text they haven't seen."""
        draft = open_draft(self.shop, pk)
        serializer = ApproveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = self.shop.products.select_for_update().get(pk=draft.product_id)
        if product.description.strip() != serializer.validated_data["replacing"].strip():
            return refuse(
                "has_description",
                _("This product has a description by now. Approving replaces it."),
                status.HTTP_409_CONFLICT,
                description=product.description,
            )
        product.description = draft.final_text
        product.save(update_fields=["description", "updated_at"])
        return decide(draft, Status.APPROVED)


class RejectView(OwnerView):
    open_to = Role.MANAGER

    @transaction.atomic
    def post(self, request, pk):
        return decide(open_draft(self.shop, pk), Status.REJECTED)


def open_draft(shop, pk):
    """Locked, so two people can't decide on it at once."""
    drafts = shop.description_drafts.select_for_update(of=("self",)).select_related("product")
    return get_object_or_404(drafts, pk=pk, status=Status.READY)


def decide(draft, decision):
    draft.status, draft.decided_at = decision, timezone.now()
    draft.save(update_fields=["status", "decided_at"])
    return Response(DraftSerializer(draft).data)
