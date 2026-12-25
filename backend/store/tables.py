"""Turning an uploaded spreadsheet into plain rows of text.

This only knows about files. What the columns mean is up to product_list.py.
"""

import csv
import datetime
import io
import statistics
import zipfile

import openpyxl
from django.utils.translation import gettext as _

MAX_BYTES = 5 * 1024 * 1024
MAX_UNZIPPED = 60 * 1024 * 1024  # An .xlsx is a zip, which can hide a huge file.
MAX_ROWS = 5000
MAX_COLUMNS = 60
MAX_CELL = 5000


class BadFile(Exception):
    """The file as a whole can't be read."""


def read_tables(data):
    """Every sheet as a list of (line number, cells), leaving out blank rows."""
    if len(data) > MAX_BYTES:
        raise BadFile(_("The file is larger than 5 MB. Remove pictures, or split it up."))
    if data.startswith(b"PK"):
        tables = read_excel(data)
    elif data.startswith(b"\xd0\xcf\x11\xe0"):
        raise BadFile(_("This is an old Excel file. Open it and save it as .xlsx or CSV."))
    else:
        tables = [read_csv(decode(data))]
    tables = [rows for rows in tables if rows]
    if not tables:
        raise BadFile(_("The file is empty."))
    return tables


def decode(data):
    try:
        if data.startswith((b"\xff\xfe", b"\xfe\xff")):
            text = data.decode("utf-16")
        else:
            text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1252", errors="replace")  # Older Excel on Windows.
    if "\x00" in text or data.startswith((b"%PDF", b"\x89PNG", b"\xff\xd8", b"{\\rtf")):
        raise BadFile(_("We can read Excel (.xlsx) and CSV files. This is something else."))
    return text


def read_csv(text):
    def lines(delimiter):
        return csv.reader(io.StringIO(text, newline=""), delimiter=delimiter)

    def typical_width(delimiter):
        first = [len(cells) for cells, _count in zip(lines(delimiter), range(30)) if any(cells)]
        return statistics.median(first or [0])

    try:
        # Comma comes last: with a tie, commas are probably in prices such as 12,50.
        reader = lines(max("\t;|,", key=typical_width))
        return keep_filled((reader.line_num, cells) for cells in reader)
    except csv.Error as error:
        raise BadFile(_("The file couldn't be read: %(reason)s.") % {"reason": error})


def read_excel(data):
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            if sum(entry.file_size for entry in archive.infolist()) > MAX_UNZIPPED:
                raise BadFile(_("The file is too large. Remove pictures, or split it up."))
        book = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
        tables = []
        for sheet in book.worksheets[:10]:
            if sheet.sheet_state != "visible":
                continue
            # The size written in a file can be wrong; the limits below still apply.
            sheet.reset_dimensions()
            rows = sheet.iter_rows(
                max_row=MAX_ROWS * 2, max_col=MAX_COLUMNS, values_only=True
            )
            tables.append(keep_filled(enumerate((map(as_text, row) for row in rows), start=1)))
        return tables
    except BadFile:
        raise
    except Exception as error:  # openpyxl raises many kinds for damaged files.
        raise BadFile(_("This Excel file couldn't be opened. Try saving it as CSV.")) from error


def as_text(value):
    if value is None:
        return ""
    if isinstance(value, bool):
        return "yes" if value else "no"
    if isinstance(value, float):
        text = f"{value:.6f}".rstrip("0").rstrip(".")
        # "1.299" could be read as one thousand; "1.2990" can't.
        return f"{text}0" if len(text.partition(".")[2]) == 3 else text
    if isinstance(value, datetime.datetime):
        return value.date().isoformat()
    return str(value)


def keep_filled(numbered_rows):
    rows = []
    for line, cells in numbered_rows:
        cells = [clean(cell) for cell in cells][:MAX_COLUMNS]
        while cells and not cells[-1]:
            cells.pop()
        if cells:
            rows.append((line, cells))
        if len(rows) > MAX_ROWS + 50:  # Some room for titles and headings.
            raise BadFile(_("The file has more than %(limit)s products. Split it up.") % {"limit": MAX_ROWS})
    return rows


def clean(cell):
    text = cell.replace("\x00", "").replace("\u00a0", " ").strip()[:MAX_CELL]
    # Our own export adds an apostrophe to stop text running as a formula.
    return text[1:] if text[:1] == "'" and text[1:2] in tuple("=+-@") else text
