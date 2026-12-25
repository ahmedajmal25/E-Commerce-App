"""Help for shop owners, in their dashboard."""

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from business.access import Role
from store.manage_views import OwnerView

from .. import support
from ..serializers import (
    HelpDetailSerializer,
    HelpRequestSerializer,
    MessageSerializer,
    QuestionSerializer,
)


class HelpView(OwnerView):
    open_to = Role.MANAGER
    throttle_scope = "help"

    def get_throttles(self):
        return [ScopedRateThrottle()] if self.request.method == "POST" else []

    def given(self, serializer_class):
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data


class QuestionsView(HelpView):
    def get(self, request):
        questions = self.shop.help_requests.select_related("shop")
        return self.page(questions, HelpRequestSerializer)

    def post(self, request):
        question = support.ask(self.shop, **self.given(QuestionSerializer))
        return Response(HelpDetailSerializer(question).data, status=status.HTTP_201_CREATED)


class QuestionView(HelpView):
    def get(self, request, pk):
        question = get_object_or_404(self.shop.help_requests, pk=pk)
        return Response(HelpDetailSerializer(question).data)

    def post(self, request, pk):
        question = get_object_or_404(self.shop.help_requests, pk=pk)
        support.write_back(question, self.given(MessageSerializer)["body"])
        return self.get(request, pk)
