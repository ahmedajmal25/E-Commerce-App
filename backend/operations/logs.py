"""Logs as one line of JSON each, without personal data.

Error messages often quote what a customer typed: a database error contains the
whole row. So only the kind of error and where it happened are written down.
"""

import json
import logging
import re
import traceback
from datetime import datetime, timezone

EMAIL = re.compile(r"[^\s@<>\"'(),;:]+@[^\s@<>\"'(),;:]+")


def without_emails(text):
    return EMAIL.sub("[email]", text)


def describe(error):
    """The kind of error, the code that raised it, and what caused it."""
    causes = []
    while error and len(causes) < 5:
        frames = traceback.extract_tb(error.__traceback__)
        causes.append(
            {
                "type": f"{type(error).__module__}.{type(error).__qualname__}",
                "at": [f"{frame.filename}:{frame.lineno} {frame.name}" for frame in frames[-12:]],
            }
        )
        error = error.__cause__ or error.__context__
    return causes


class JsonFormatter(logging.Formatter):
    def format(self, record):
        entry = {
            "time": datetime.fromtimestamp(record.created, timezone.utc).isoformat(),
            "level": record.levelname.lower(),
            "logger": record.name,
            "message": without_emails(record.getMessage()),
        }
        request = getattr(record, "request", None)
        if hasattr(request, "path"):  # The development server passes a socket here.
            entry["method"] = request.method
            entry["path"] = without_emails(request.path)  # Without the search part.
            entry["shop"] = request.headers.get("X-Shop", "")
        if hasattr(record, "status_code"):
            entry["status"] = record.status_code
        if record.exc_info and record.exc_info[1]:
            entry["error"] = describe(record.exc_info[1])
        return json.dumps(entry, ensure_ascii=False)
