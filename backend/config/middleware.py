from django.conf import settings
from django.utils import translation

from store.models import Shop


class LanguageMiddleware:
    """Answers in the visitor's own choice, else the shop's language, else the browser's.

    Next.js sends the choice as X-Language. i18n/request.ts decides the same way.
    """

    def __init__(self, get_response):
        self.get_response = get_response
        self.languages = dict(settings.LANGUAGES)

    def __call__(self, request):
        code = request.headers.get("X-Language", "")
        if code not in self.languages and (slug := request.headers.get("X-Shop")):
            code = Shop.objects.filter(slug=slug).values_list("language", flat=True).first()
        if code not in self.languages:
            code = translation.get_language_from_request(request)
        with translation.override(code):
            return self.get_response(request)
