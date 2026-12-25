"""Is everything running? Read by monitoring and by the platform admin."""

from contextlib import contextmanager
from datetime import timedelta

from django.db import DatabaseError, connection
from django.utils import timezone

from .models import JobRun

# run_jobs is meant to run every five minutes.
JOBS_LATE_AFTER = timedelta(minutes=30)
KEEP_RUNS = timedelta(days=7)


@contextmanager
def recorded_run():
    run = JobRun.objects.create()
    try:
        yield
    except Exception as error:
        run.error = type(error).__name__[:100]
        raise
    finally:
        run.finished_at = timezone.now()
        run.save()
        JobRun.objects.filter(started_at__lt=run.started_at - KEEP_RUNS).delete()


def database_works():
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        return True
    except DatabaseError:
        return False


def jobs_status():
    last = JobRun.objects.filter(finished_at__isnull=False).first()
    good = JobRun.objects.filter(finished_at__isnull=False, error="").first()
    late = good is None or good.finished_at < timezone.now() - JOBS_LATE_AFTER
    return {
        "late": late,
        "last_success": good.finished_at if good else None,
        "last_error": last.error if last else "",
    }
