from dataclasses import dataclass, replace
from decimal import Decimal

from .money import percent_of, to_cents
from .rates import rate_for


@dataclass(frozen=True)
class Line:
    text: str
    quantity: Decimal
    unit_cents: int
    tax_class: str = "standard"
    discount: Decimal = Decimal(0)

    @property
    def net(self):
        full = to_cents(Decimal(self.quantity) * self.unit_cents)
        return full - percent_of(full, self.discount)

    @property
    def tax(self):
        return percent_of(self.net, rate_for(self.tax_class))

    def reversed(self):
        return replace(self, quantity=-Decimal(self.quantity))
