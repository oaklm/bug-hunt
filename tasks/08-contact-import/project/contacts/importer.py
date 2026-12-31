import csv

from .clean import clean_email, clean_phone, split_cell


def import_csv(book, file):
    """Read a list into the book. Returns how many rows were new and joined."""
    result = {"new": 0, "joined": 0, "empty": 0}
    for row in csv.DictReader(file):
        name = (row.get("name") or "").strip()
        emails = [clean_email(part) for part in split_cell(row.get("email"))]
        phones = [digits for part in split_cell(row.get("phone")) if (digits := clean_phone(part))]
        if not (name or emails or phones):
            result["empty"] += 1
        elif book.add(name, emails, phones):
            result["new"] += 1
        else:
            result["joined"] += 1
    return result
