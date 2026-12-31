"""Everything here counts in cents."""

from decimal import ROUND_HALF_UP, Decimal


def to_cents(amount):
    """Round an exact number of cents to whole cents."""
    return int(amount.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def percent_of(cents, percent):
    """A percentage of an amount, for example 8.5 percent of 1,000 cents."""
    return round(cents * float(percent) / 100)


def show(cents):
    """1234 becomes 12.34."""
    sign = "-" if cents < 0 else ""
    whole, rest = divmod(abs(cents), 100)
    return f"{sign}{whole:,}.{rest:02d}"
