from django.db import migrations

from store.models import new_access_key


def forwards(apps, schema_editor):
    """Shops from before there were plans stay open, and belong to the platform."""
    apps.get_model("store", "Shop").objects.update(is_published=True, plan="complimentary")
    # A new column gets one default for every row, but each key must be unique.
    Order = apps.get_model("store", "Order")
    for pk in Order.objects.values_list("pk", flat=True):
        Order.objects.filter(pk=pk).update(access_key=new_access_key())


class Migration(migrations.Migration):
    dependencies = [("store", "0002_platform")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
