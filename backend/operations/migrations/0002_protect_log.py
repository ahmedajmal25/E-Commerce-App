"""Makes the database itself refuse to change or delete log entries.

On SQLite, a later migration that alters this table has to add the triggers
again, because Django rebuilds the table there."""

from django.db import migrations

TABLE = "operations_logentry"
MESSAGE = "The log cannot be changed"


def protect(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute(
            f"""CREATE FUNCTION operations_protect_log() RETURNS trigger AS $$
            BEGIN RAISE EXCEPTION '{MESSAGE}'; END; $$ LANGUAGE plpgsql"""
        )
        schema_editor.execute(
            f"""CREATE TRIGGER operations_protect_log BEFORE UPDATE OR DELETE ON {TABLE}
            FOR EACH ROW EXECUTE FUNCTION operations_protect_log()"""
        )
    elif schema_editor.connection.vendor == "sqlite":
        for event in ("update", "delete"):
            schema_editor.execute(
                f"""CREATE TRIGGER operations_no_log_{event} BEFORE {event.upper()} ON {TABLE}
                BEGIN SELECT RAISE(ABORT, '{MESSAGE}'); END"""
            )


def unprotect(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute("DROP FUNCTION operations_protect_log() CASCADE")
    elif schema_editor.connection.vendor == "sqlite":
        for event in ("update", "delete"):
            schema_editor.execute(f"DROP TRIGGER operations_no_log_{event}")


class Migration(migrations.Migration):
    dependencies = [("operations", "0001_initial")]
    operations = [migrations.RunPython(protect, unprotect)]
