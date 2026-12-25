from django.db import migrations


def move_phones(apps, schema_editor):
    """Every order has a phone number now, not just those entered by hand."""
    Order = apps.get_model("store", "Order")
    for sale in apps.get_model("business", "OfflineSale").objects.exclude(phone="").iterator():
        Order.objects.filter(pk=sale.order_id).update(phone=sale.phone)


class Migration(migrations.Migration):
    dependencies = [("business", "0001_initial"), ("store", "0011_order_phone")]

    operations = [
        migrations.RunPython(move_phones, migrations.RunPython.noop),
        migrations.RemoveField("offlinesale", "phone"),
    ]
