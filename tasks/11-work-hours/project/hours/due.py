from calendar import monthrange
from datetime import date

from .offices import days_off

HALF_DAYS = {(12, 24), (12, 31)}


def minutes_due(calendar, person, year, month):
    """The minutes that somebody has to work in a month."""
    closed = days_off(calendar, person.office, year)
    total = 0
    for number in range(1, monthrange(year, month)[1] + 1):
        day = date(year, month, number)
        if day in closed:
            continue
        planned = person.plan[day.weekday()]
        total += planned // 2 if (month, number) in HALF_DAYS else planned
    return total
