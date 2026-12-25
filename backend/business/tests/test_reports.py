from decimal import Decimal

from django.utils import timezone

from aftersales import refunds, returns
from business.models import StockChange

from .base import BusinessTestCase, new_id


class ReportTests(BusinessTestCase):
    def sale(self, quantity=2, method="cash"):
        data = {"request_id": new_id(), "items": [{"product": self.product.pk, "quantity": quantity}],
                "payment_method": method}
        response = self.post("orders/by-hand", data)
        self.assertEqual(response.status_code, 201, response.content)
        return self.shop.orders.get(number=response.json()["number"])

    def report(self, query=""):
        response = self.get(f"reports{query}")
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    def test_amounts_match_orders_refunds_included(self):
        order = self.sale()
        self.sale(1, "terminal")
        refunds.give_back(order, Decimal("5.00"), Decimal("0"), paid_back=True)
        data = self.report()
        now = data["current"]
        self.assertEqual((now["orders"], now["sales"], now["refunds"], now["revenue"]), (2, "31.50", "5.00", "26.50"))
        self.assertEqual(sum(Decimal(v["gross"]) for v in data["vat"]), Decimal("26.50"))
        self.assertEqual(sum(Decimal(v["tax"]) for v in data["vat"]), Decimal(now["tax"]))
        self.assertEqual(sum(Decimal(d["revenue"]) for d in data["days"]), Decimal("26.50"))
        self.assertEqual(sum(Decimal(p["revenue"]) for p in data["payments"]), Decimal("26.50"))
        self.assertEqual((data["products"][0]["quantity"], data["categories"][0]["name"]), (3, "Books"))
        self.assertEqual(data["previous"]["revenue"], "0.00")
        csv = self.get("reports/vat/csv")
        self.assertIn(b"rate,net,tax,gross", csv.content)

    def test_cancelled_sale_nets_to_nothing(self):
        order = self.buy(2)
        self.post(f"orders/{order.number}/ship")
        self.post(f"orders/{order.number}/deliver")
        self.assertEqual(self.report()["current"]["revenue"], "21.00")
        self.assertEqual(self.report("?from=2001-01-01&to=2001-01-31")["current"]["orders"], 0)
        self.assertEqual(self.get("reports?from=2026-02-01&to=2026-01-01").status_code, 400)

    def test_returns_go_back_to_stock_and_leave_the_report(self):
        order = self.sale()
        item = order.items.get()
        request = returns.create(order, {item.pk: 1}, "Bo", "bo@example.test", reason="changed_mind")
        returns.answer(request, True)
        returns.receive(request, by=self.helper)
        change = StockChange.objects.get(reason="return")
        self.assertEqual((change.change, change.by, self.stock()), (1, self.helper, 4))
        returns.refund(request, Decimal("10.50"), Decimal("0"), paid_back=True, by=self.manager)
        data = self.report()
        self.assertEqual(data["products"][0]["quantity"], 1)
        self.assertEqual(data["current"]["revenue"], "10.50")
        self.assertEqual([e.kind for e in order.events.all()][-2:], ["returned", "refunded"])

    def test_another_shop(self):
        self.sale()
        _shop, other, _product = self.other_shop()
        self.assertEqual(self.get("reports", other).json()["current"]["orders"], 0)

    def test_helper_cannot_cancel_a_paid_order(self):
        order = self.sale()
        self.shop.orders.filter(pk=order.pk).update(status="paid", paid_at=timezone.now())
        helper = self.as_user(self.helper)
        self.assertEqual(self.post(f"orders/{order.number}/cancel", client=helper).status_code, 403)
