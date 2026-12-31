from dataclasses import dataclass

from .lines import Line


@dataclass(frozen=True)
class Invoice:
    number: str
    lines: tuple[Line, ...]

    @property
    def net(self):
        return sum(line.net for line in self.lines)

    @property
    def tax(self):
        return sum(line.tax for line in self.lines)

    @property
    def total(self):
        return self.net + self.tax

    def tax_by_class(self):
        """Tax for each class on this invoice, in the order of the lines."""
        taxes = {}
        for line in self.lines:
            taxes[line.tax_class] = taxes.get(line.tax_class, 0) + line.tax
        return taxes

    def credit_note(self, number):
        return Invoice(number, tuple(line.reversed() for line in self.lines))
