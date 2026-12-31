import json
import sys

from . import ContactBook, import_csv

book = ContactBook()
with open(sys.argv[1], newline="", encoding="utf-8") as file:
    result = import_csv(book, file)
json.dump({**result, "contacts": [contact.as_dict() for contact in book.contacts]}, sys.stdout, indent=2)
print()
