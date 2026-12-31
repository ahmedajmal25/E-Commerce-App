"""Every owner endpoint, tried by every role. A new one fails until it is listed."""

from django.urls import get_resolver

from store.manage_views import OwnerView

from .base import BusinessTestCase

OWNER, MANAGER, HELPER = "owner", "manager", "helper"
RANK = {HELPER: 0, MANAGER: 1, OWNER: 2}

# path: {method: the lowest role that may use it}
ALLOWED = {
    "manage/shop": {"get": HELPER, "patch": MANAGER, "post": None},
    "manage/shop/publish": {"post": MANAGER},
    "manage/shop/preview": {"post": MANAGER},
    "manage/overview": {"get": HELPER},
    "manage/products": {"get": HELPER, "post": MANAGER},
    "manage/products/<int:pk>": {"get": HELPER, "patch": MANAGER, "delete": MANAGER},
    "manage/categories": {"get": HELPER, "post": MANAGER},
    "manage/categories/<int:pk>": {"patch": MANAGER, "delete": MANAGER},
    "manage/import/confirm": {"post": MANAGER},
    "manage/export/products": {"get": MANAGER},
    "manage/export/orders": {"get": MANAGER},
    "manage/orders": {"get": HELPER},
    "manage/orders/<str:number>": {"get": HELPER},
    "manage/orders/<str:number>/<str:action>": {"post": HELPER},
    "manage/discounts": {"get": MANAGER, "post": MANAGER},
    "manage/discounts/<int:pk>": {"patch": MANAGER, "delete": MANAGER},
    "manage/reviews": {"get": MANAGER},
    "manage/reviews/<int:pk>": {"patch": MANAGER},
    "manage/billing/subscribe": {"post": OWNER},
    "manage/billing/portal": {"post": OWNER},
    "manage/payments/connect": {"post": OWNER},
    "manage/payments/refresh": {"post": OWNER},
    "manage/staff": {"get": OWNER, "post": OWNER},
    "manage/staff/<int:pk>": {"patch": OWNER, "delete": OWNER},
    "manage/staff/invitations/<int:pk>": {"delete": OWNER},
    "manage/customers": {"get": HELPER},
    "manage/customers/export": {"get": MANAGER},
    "manage/customers/<int:pk>": {"get": HELPER, "patch": HELPER},
    "manage/customers/<int:pk>/export": {"get": MANAGER},
    "manage/customers/<int:pk>/erase": {"post": MANAGER},
    "manage/orders/ship": {"post": HELPER},
    "manage/orders/tracking": {"post": HELPER},
    "manage/orders/packing": {"get": HELPER},
    "manage/orders/by-hand": {"post": HELPER},
    "manage/orders/by-hand/total": {"post": HELPER},
    "manage/orders/<str:number>/paid": {"post": HELPER},
    "manage/orders/<str:number>/timeline": {"get": HELPER},
    "manage/orders/<str:number>/notes": {"post": HELPER},
    "manage/orders/<str:number>/notes/<int:pk>": {"delete": HELPER},
    "manage/stock": {"post": HELPER},
    "manage/stock/history": {"get": HELPER},
    "manage/stock/settings": {"get": HELPER, "patch": MANAGER},
    "manage/reports": {"get": MANAGER},
    "manage/reports/<str:section>/csv": {"get": MANAGER},
    "manage/cross-border": {"get": MANAGER},
    "manage/seller": {"get": MANAGER, "patch": MANAGER},
    "manage/orders/<str:number>/aftersales": {"get": HELPER},
    "manage/orders/<str:number>/refund": {"post": MANAGER},
    "manage/documents/export": {"get": MANAGER},
    "manage/documents/<int:pk>": {"get": HELPER},
    "manage/returns": {"get": HELPER},
    "manage/returns/<int:pk>/<str:action>": {"post": HELPER},
    "manage/help": {"get": MANAGER, "post": MANAGER},
    "manage/help/<int:pk>": {"get": MANAGER, "post": MANAGER},
    "manage/legal": {"get": MANAGER},
    "manage/descriptions": {"get": MANAGER, "post": MANAGER},
    "manage/descriptions/<int:pk>": {"patch": MANAGER},
    "manage/descriptions/<int:pk>/approve": {"post": MANAGER},
    "manage/descriptions/<int:pk>/reject": {"post": MANAGER},
    "manage/legal/<str:kind>": {"get": MANAGER, "put": MANAGER, "delete": MANAGER},
}
# Without this, closing the shop is what is being asked for.
BODIES = {"manage/shop/publish": {"published": True}}
METHODS = ["get", "post", "put", "patch", "delete"]


def owner_views(resolver=None, prefix=""):
    """{path: view class} for everything built on OwnerView."""
    found = {}
    for entry in (resolver or get_resolver()).url_patterns:
        path = prefix + str(entry.pattern)
        if hasattr(entry, "url_patterns"):
            found |= owner_views(entry, path)
        elif issubclass(getattr(entry.callback, "view_class", object), OwnerView):
            found.setdefault(path.removeprefix("api/"), entry.callback.view_class)
    return found


def address(path):
    for part, value in {"<int:pk>": "999999", "<str:number>": "SM-0", "<str:action>": "ship", "<int:pk>": "999999", "<str:kind>": "terms", "<str:section>": "vat"}.items():
        path = path.replace(part, value)
    return f"/api/{path}"


class PermissionTests(BusinessTestCase):
    def test_every_endpoint_is_listed(self):
        for path, view in owner_views().items():
            with self.subTest(path):
                self.assertIn(path, ALLOWED, "Say who may use it.")
                have = {m for m in METHODS if hasattr(view, m)}
                self.assertEqual(have - set(ALLOWED[path]), set())

    def test_every_role(self):
        users = {OWNER: self.user, MANAGER: self.manager, HELPER: self.helper}
        for path in owner_views():
            for method, needed in ALLOWED.get(path, {}).items():
                if needed is None:
                    continue
                for role, user in users.items():
                    with self.subTest(path=path, method=method, role=role):
                        response = getattr(self.as_user(user), method)(address(path), BODIES.get(path, {}), format="json")
                        if RANK[role] < RANK[needed]:
                            self.assertEqual(response.status_code, 403, response.content[:200])
                        else:
                            self.assertNotIn(response.status_code, [401, 403, 500], response.content[:200])

    def test_signed_out_and_strangers(self):
        from accounts.models import User

        stranger = self.as_user(User.objects.create_user("nobody@example.test", "x"))
        anonymous = self.new_client(shop="")
        for path in owner_views():
            method = next(m for m, role in ALLOWED[path].items() if role)
            with self.subTest(path):
                self.assertEqual(getattr(anonymous, method)(address(path)).status_code, 403)
                self.assertEqual(getattr(stranger, method)(address(path)).status_code, 404)
