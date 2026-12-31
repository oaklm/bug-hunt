# Work hours

Prints the monthly sheet with the hours that everybody had to work, did work and has too many or too few.

- `month_sheet(calendar, people, work, year, month, office=None)` returns the sheet as text. `work` holds the minutes for each person and day: `{"P-01": {date(2026, 5, 4): 480}}`. With `office` it only has the people of that office.
- Everybody has a plan with the minutes for each day of the week. Nothing is due on a day off.
- Some days are off everywhere. `Calendar(load)` knows them. `load(year)` reads the list from the shared drive, which is slow, so each year is read once in a run.
- An office can have days off of its own. They count for its people only.
- Half of the day is due on 24 and 31 December.

Run the tests with `python3 -m unittest`.
