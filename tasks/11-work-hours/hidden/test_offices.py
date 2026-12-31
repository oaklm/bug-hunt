import random
import unittest
from datetime import date, timedelta

from hours import Calendar, Office, Person, month_sheet

BIRCH = Office("Birch", own_days=((5, 14), (8, 3)))
CEDAR = Office("Cedar")
MAPLE = Office("Maple", own_days=((5, 15), (5, 1), (12, 24)))
OAK = Office("Oak")
NO_THURSDAY = (480, 480, 480, 0, 480, 0, 0)

PEOPLE = [
    Person("P-01", BIRCH), Person("P-02", BIRCH, NO_THURSDAY),
    Person("P-11", CEDAR), Person("P-14", CEDAR, NO_THURSDAY),
    Person("P-21", MAPLE), Person("P-31", OAK), Person("P-32", OAK, NO_THURSDAY),
]


def common(year):
    return [date(year, 1, 1), date(year, 5, 1), date(year, 12, 25)]


def due(person, year, month):
    """The rules from the README, counted day by day."""
    closed = {(day.month, day.day) for day in common(year)} | set(person.office.own_days)
    day, minutes = date(year, month, 1), 0
    while day.month == month:
        if (day.month, day.day) not in closed:
            half = (day.month, day.day) in ((12, 24), (12, 31))
            minutes += person.plan[day.weekday()] // (2 if half else 1)
        day += timedelta(days=1)
    return f"{minutes // 60}:{minutes % 60:02d}"


def rows(sheet):
    return {line.split()[1]: line.split()[2:] for line in sheet.splitlines()[1:]}


class OfficesTest(unittest.TestCase):
    def assertDue(self, sheet, people, year, month):
        self.assertEqual(
            {person: values[0] for person, values in rows(sheet).items()},
            {person.id: due(person, year, month) for person in people},
        )

    def test_the_sheet_from_the_report(self):
        people = [person for person in PEOPLE if person.office is not MAPLE]
        plan = {}
        for person in people:
            closed = common(2026) + ([date(2026, 5, 14)] if person.office is BIRCH else [])
            days = [date(2026, 5, number) for number in range(1, 32)]
            plan[person.id] = {day: person.plan[day.weekday()] for day in days if day not in closed}
        sheet = month_sheet(Calendar(common), people, plan, 2026, 5)
        self.assertEqual({values[2] for values in rows(sheet).values()}, {"0:00"})

    def test_all_months_with_one_calendar(self):
        calendar = Calendar(common)
        for year in (2025, 2026, 2027):
            for month in range(1, 13):
                self.assertDue(month_sheet(calendar, PEOPLE, {}, year, month), PEOPLE, year, month)

    def test_the_order_of_the_sheets_does_not_matter(self):
        chance = random.Random(3)
        sheets = [(office, month) for office in (None, "Birch", "Cedar", "Maple", "Oak") for month in (5, 8, 12)] * 2
        for _ in range(10):
            chance.shuffle(sheets)
            calendar = Calendar(common)
            for office, month in sheets:
                people = [person for person in PEOPLE if office in (None, person.office.name)]
                self.assertDue(month_sheet(calendar, PEOPLE, {}, 2026, month, office), people, 2026, month)


class StillWorksTest(unittest.TestCase):
    def test_each_year_is_read_once(self):
        read = []

        def load(year):
            read.append(year)
            return common(year)

        calendar = Calendar(load)
        for _ in range(3):
            month_sheet(calendar, PEOPLE, {}, 2026, 5)
            month_sheet(calendar, PEOPLE, {}, 2027, 1)
        self.assertEqual(sorted(read), [2026, 2027])

    def test_own_days_count_in_their_office(self):
        sheet = rows(month_sheet(Calendar(common), PEOPLE, {}, 2026, 5, "Birch"))
        self.assertEqual((sheet["P-01"][0], sheet["P-02"][0]), ("152:00", "128:00"))

    def test_the_list_can_be_any_kind_of_collection(self):
        for kind in (list, tuple, set, iter):
            sheet = month_sheet(Calendar(lambda year: kind(common(year))), PEOPLE[2:3], {}, 2026, 5)
            self.assertEqual(rows(sheet)["P-11"][0], "160:00")


if __name__ == "__main__":
    unittest.main()
