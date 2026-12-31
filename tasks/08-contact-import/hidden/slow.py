"""Runs one large import on its own, so that the test can stop it. Prints the counts as JSON."""

import io
import json
import sys

from contacts import ContactBook, import_csv

kind, rows = sys.argv[1], int(sys.argv[2])
lines = ["name,email,phone"]
for number in range(rows):
    phone = f"+1 555 {number:07d}"
    if kind == "phones":
        # Every fourth row has the number that belongs to an earlier row, without
        # the country. Half of those earlier rows really have it.
        phone = f"0555 {number // 2:07d}" if number % 4 == 3 else phone
        lines.append(f"Row {number},,{phone}")
    elif kind == "both":
        lines.append(f"Row {number},row{number}@example.com,{phone}")
    elif kind == "one contact":
        lines.append(f"Row {number},same@example.com,{phone}")
book = ContactBook()
result = import_csv(book, io.StringIO("\n".join(lines)))
json.dump([result["new"], result["joined"], len(book.contacts)], sys.stdout)
