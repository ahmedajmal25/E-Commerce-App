"""Orders from before VAT was kept for each line get the one rate their shop had."""

from django.db import migrations


def backfill(apps, schema_editor):
    Order = apps.get_model("store", "Order")
    OrderItem = apps.get_model("store", "OrderItem")
    for order in Order.objects.filter(tax_lines=[]).iterator():
        gross = order.total
        rate = (order.tax / (gross - order.tax) * 100) if gross > order.tax else 0
        rate = round(rate, 1)
        order.tax_lines = [
            {"rate": f"{rate:.2f}", "net": str(gross - order.tax), "tax": str(order.tax), "gross": str(gross)}
        ]
        order.delivered_at = order.shipped_at if order.status == "delivered" else None
        order.save(update_fields=["tax_lines", "delivered_at"])
        OrderItem.objects.filter(order=order).update(tax_rate=rate)


class Migration(migrations.Migration):
    dependencies = [("store", "0008_category_reduced_vat_order_delivered_at_and_more")]
    operations = [migrations.RunPython(backfill, migrations.RunPython.noop)]
