from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class Office:
    name: str
    own_days: tuple[tuple[int, int], ...] = ()  # (month, day), the same in every year


def days_off(calendar, office, year):
    """All days of a year on which an office is closed, apart from weekends."""
    days = calendar.common_days(year)
    days |= {date(year, month, day) for month, day in office.own_days}
    return days
