from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("accounts.urls")),
    path("api/", include("business.urls")),
    path("api/", include("descriptions.urls")),
    path("api/", include("aftersales.urls")),
    path("api/", include("store.urls")),
    path("api/", include("operations.urls")),
    *static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT),
]
