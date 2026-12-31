import io
import json
import os
import random
import subprocess
import sys
import time
import unittest

from contacts import ContactBook, import_csv

ROWS = 30_000
SECONDS = 10  # An import that does not compare every row with all others needs less than one.


class LargeListTest(unittest.TestCase):
    """All imports start together, so the limit is waited for once at most."""

    @classmethod
    def setUpClass(cls):
        here = os.path.dirname(os.path.abspath(__file__))
        top = os.path.dirname(here)
        cls.end = time.monotonic() + SECONDS
        cls.imports = {
            kind: subprocess.Popen(
                [sys.executable, os.path.join(here, "slow.py"), kind, str(ROWS)],
                cwd=top, env={**os.environ, "PYTHONPATH": top}, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
            )
            for kind in ("phones", "both", "one contact")
        }

    @classmethod
    def tearDownClass(cls):
        for process in cls.imports.values():
            process.kill()
            process.communicate()

    def counts(self, kind):
        """How many rows were new and joined, and how many contacts there are."""
        process = self.imports[kind]
        try:
            output, errors = process.communicate(timeout=max(0.1, self.end - time.monotonic()))
        except subprocess.TimeoutExpired:
            self.fail(f"{ROWS} rows took more than {SECONDS} seconds")
        self.assertEqual(process.returncode, 0, errors)
        return json.loads(output)

    def test_list_with_only_numbers(self):
        # One row in eight repeats the number of an earlier row.
        self.assertEqual(self.counts("phones"), [ROWS * 7 // 8, ROWS // 8, ROWS * 7 // 8])

    def test_list_with_addresses_and_numbers(self):
        self.assertEqual(self.counts("both"), [ROWS, 0, ROWS])

    def test_one_contact_with_many_numbers(self):
        self.assertEqual(self.counts("one contact"), [1, ROWS - 1, 1])


def expected(rows):
    """The rules from the README, written down as simply as possible."""
    contacts = []
    for name, emails, phones in rows:
        for contact in contacts:
            same_email = any(email in contact["emails"] for email in emails)
            same_phone = any(phone[-9:] == known[-9:] for phone in phones for known in contact["phones"])
            if same_email or same_phone:
                break
        else:
            contact = {"name": "", "emails": [], "phones": []}
            contacts.append(contact)
        contact["name"] = contact["name"] or name
        contact["emails"] += [email for email in dict.fromkeys(emails) if email not in contact["emails"]]
        contact["phones"] += [phone for phone in dict.fromkeys(phones) if phone not in contact["phones"]]
    return contacts


def imported(rows):
    book = ContactBook()
    lines = ["name,email,phone"] + [f"{name},{';'.join(emails)},{';'.join(phones)}" for name, emails, phones in rows]
    import_csv(book, io.StringIO("\n".join(lines)))
    return [contact.as_dict() for contact in book.contacts]


class SameResultTest(unittest.TestCase):
    def test_a_row_that_fits_two_contacts_joins_the_older_one(self):
        rows = [
            ("One", ["one@example.com"], []),
            ("Two", [], ["15550000002"]),
            ("Both", ["one@example.com"], ["05550000002"]),
            ("Later", [], ["5550000002"]),
        ]
        self.assertEqual(imported(rows), expected(rows))
        self.assertEqual([len(contact["phones"]) for contact in imported(rows)], [2, 1])

    def test_random_lists(self):
        chance = random.Random(7)
        for _ in range(400):
            numbers = [f"{chance.choice(['', '0', '1', '44'])}{555000000 + chance.randrange(8)}" for _ in range(12)]
            numbers += ["100", "2100", "12"]
            addresses = [f"a{number}@example.com" for number in range(8)]
            rows = [
                (f"Row {number}", chance.sample(addresses, chance.choice([0, 0, 1, 2])), chance.sample(numbers, chance.choice([0, 1, 1, 2])))
                for number in range(25)
            ]
            self.assertEqual(imported(rows), expected(rows))


if __name__ == "__main__":
    unittest.main()
