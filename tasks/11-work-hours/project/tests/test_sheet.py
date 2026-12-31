import unittest
from datetime import date

from hours import Calendar, Office, Person, month_sheet

OAK = Office("Oak")
BIRCH = Office("Birch", own_days=((5, 14),))


def calendar():
    return Calendar(lambda year: [date(year, 1, 1), date(year, 5, 1), date(year, 12, 25)])


class SheetTest(unittest.TestCase):
    def row(self, person, year, month, days=None):
        sheet = month_sheet(calendar(), [person], {person.id: days or {}}, year, month)
        return sheet.splitlines()[1].split()[2:]

    def test_full_time(self):
        days = {date(2026, 5, 4): 480, date(2026, 5, 5): 510, date(2026, 6, 1): 480}
        self.assertEqual(self.row(Person("P-01", OAK), 2026, 5, days), ["160:00", "16:30", "-143:30"])

    def test_part_time(self):
        person = Person("P-02", OAK, plan=(300, 300, 0, 0, 0, 0, 0))
        self.assertEqual(self.row(person, 2026, 5)[0], "40:00")

    def test_day_off_in_one_office(self):
        self.assertEqual(self.row(Person("P-03", BIRCH), 2026, 5)[0], "152:00")

    def test_december(self):
        self.assertEqual(self.row(Person("P-01", OAK), 2026, 12)[0], "168:00")

    def test_order_and_choice_of_an_office(self):
        people = [Person("P-09", OAK), Person("P-02", OAK), Person("P-05", Office("Cedar"))]
        sheet = month_sheet(calendar(), people, {}, 2026, 6)
        self.assertEqual([line.split()[1] for line in sheet.splitlines()[1:]], ["P-05", "P-02", "P-09"])
        self.assertEqual(len(month_sheet(calendar(), people, {}, 2026, 6, office="Oak").splitlines()), 3)


if __name__ == "__main__":
    unittest.main()
