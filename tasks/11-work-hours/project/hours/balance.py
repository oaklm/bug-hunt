from dataclasses import dataclass

from .due import minutes_due


@dataclass(frozen=True)
class Balance:
    due: int
    worked: int

    @property
    def difference(self):
        return self.worked - self.due


def month_balance(calendar, person, days, year, month):
    worked = sum(minutes for day, minutes in days.items() if (day.year, day.month) == (year, month))
    return Balance(minutes_due(calendar, person, year, month), worked)
