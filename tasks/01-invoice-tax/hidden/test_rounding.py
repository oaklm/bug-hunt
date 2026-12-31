import unittest
from decimal import Decimal
from fractions import Fraction

from invoicing import Invoice, Line, render
from invoicing.rates import TAX


def half_up(exact):
    """Round a positive fraction, half a cent up. Uses whole numbers only."""
    return (2 * exact.numerator + exact.denominator) // (2 * exact.denominator)


def percent(cents, rate):
    return half_up(Fraction(cents) * Fraction(rate) / 100)


class RoundingTest(unittest.TestCase):
    def test_the_two_invoices_from_the_report(self):
        notebook = Invoice("N", (Line("Notebook", Decimal(1), 250, "reduced"),))
        self.assertEqual((notebook.tax, notebook.total), (13, 263))
        pen = Invoice("P", (Line("Pen", Decimal(1), 150, "reduced"),))
        self.assertEqual((pen.tax, pen.total), (8, 158))
        self.assertIn("0.13", render(notebook))

    def test_tax_for_every_price_up_to_100(self):
        for tax_class, rate in TAX.items():
            for cents in range(0, 10001):
                line = Line("x", Decimal(1), cents, tax_class)
                self.assertEqual(line.tax, percent(cents, rate), f"{cents} cents, {tax_class}")

    def test_discounts_round_the_same_way(self):
        for discount in ("5", "12.5", "33"):
            for cents in range(0, 2001):
                line = Line("x", Decimal(1), cents, "none", Decimal(discount))
                self.assertEqual(line.net, cents - percent(cents, Decimal(discount)), f"{cents} cents, {discount} percent")


class StillWorksTest(unittest.TestCase):
    def test_credit_notes_mirror_every_amount(self):
        for cents in range(1, 1001):
            lines = (Line("x", Decimal(1), cents, "reduced"), Line("y", Decimal("1.5"), cents, "standard", Decimal(5)))
            invoice = Invoice("I", lines)
            note = invoice.credit_note("C")
            self.assertEqual((note.net, note.tax, note.total), (-invoice.net, -invoice.tax, -invoice.total), f"{cents} cents")
            for line, back in zip(invoice.lines, note.lines):
                self.assertEqual((back.net, back.tax), (-line.net, -line.tax), f"{cents} cents")

    def test_tax_is_rounded_for_each_line(self):
        lines = tuple(Line("x", Decimal(1), 110, "reduced") for _ in range(3))
        self.assertEqual(Invoice("I", lines).tax, 18)

    def test_amounts_stay_whole_numbers(self):
        line = Line("x", Decimal("0.5"), 333, "standard", Decimal(5))
        self.assertIsInstance(line.net, int)
        self.assertIsInstance(line.tax, int)


if __name__ == "__main__":
    unittest.main()
