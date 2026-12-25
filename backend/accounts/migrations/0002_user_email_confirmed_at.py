from django.db import migrations, models


def trust_existing(apps, schema_editor):
    """Accounts from before there was anything to confirm."""
    User = apps.get_model("accounts", "User")
    User.objects.update(email_confirmed_at=models.F("date_joined"))


class Migration(migrations.Migration):
    dependencies = [("accounts", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="user",
            name="email_confirmed_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(trust_existing, migrations.RunPython.noop),
    ]
