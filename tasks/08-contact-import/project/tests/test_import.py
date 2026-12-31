import io
import unittest

from contacts import ContactBook, import_csv


def read(*rows):
    book = ContactBook()
    result = import_csv(book, io.StringIO("name,email,phone\n" + "\n".join(rows)))
    return book.contacts, result


class ImportTest(unittest.TestCase):
    def test_joins_rows_with_the_same_address(self):
        contacts, result = read("Front desk,info@example.com,", "Desk,INFO@example.com,555 0100", "Shop,shop@example.com,")
        self.assertEqual(result, {"new": 2, "joined": 1, "empty": 0})
        self.assertEqual(contacts[0].as_dict(), {"name": "Front desk", "emails": ["info@example.com"], "phones": ["5550100"]})

    def test_joins_rows_with_the_same_number(self):
        contacts, _ = read("Desk,,+44 20 7946 0018", "Desk 2,desk@example.com,020 7946 0018", "Other,,020 7946 0019")
        self.assertEqual([contact.name for contact in contacts], ["Desk", "Other"])
        self.assertEqual(contacts[0].phones, ["442079460018", "02079460018"])

    def test_short_numbers_have_to_be_equal(self):
        contacts, _ = read("One,,100", "Two,,2100", "Three,,100")
        self.assertEqual([contact.name for contact in contacts], ["One", "Two"])

    def test_several_values_in_a_cell(self):
        contacts, _ = read("One,a@example.com; b@example.com,", "Two,b@example.com,")
        self.assertEqual(len(contacts), 1)

    def test_empty_rows(self):
        self.assertEqual(read("One,a@example.com,", ",,", "No contact data,,")[1], {"new": 2, "joined": 0, "empty": 1})


if __name__ == "__main__":
    unittest.main()
