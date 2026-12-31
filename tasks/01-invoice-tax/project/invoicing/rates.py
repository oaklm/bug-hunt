from decimal import Decimal

# Percent of the net amount.
TAX = {
    "standard": Decimal("17.5"),
    "reduced": Decimal("5"),
    "books": Decimal("4.6"),
    "none": Decimal("0"),
}


def rate_for(tax_class):
    try:
        return TAX[tax_class]
    except KeyError:
        raise ValueError(f"unknown tax class: {tax_class}") from None
