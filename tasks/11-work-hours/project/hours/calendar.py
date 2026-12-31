class Calendar:
    """The days that are off in every office."""

    def __init__(self, load):
        self._load = load
        self._years = {}

    def common_days(self, year):
        if year not in self._years:
            self._years[year] = set(self._load(year))
        return self._years[year]
