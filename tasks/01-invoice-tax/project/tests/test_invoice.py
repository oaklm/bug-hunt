import unittest
from decimal import Decimal

from invoicing import Invoice, Line, render


class InvoiceTest(unittest.TestCase):
    def test_adds_up_its_lines(self):
        invoice = Invoice("A-1", (
            Line("Desk lamp", Decimal(1), 3999),
            Line("Tea, 100 g", Decimal(3), 420, "reduced"),
        ))
        self.assertEqual(invoice.net, 3999 + 1260)
        self.assertEqual(invoice.tax, 700 + 63)
        self.assertEqual(invoice.total, 6022)

    def test_quantities_can_have_a_fraction(self):
        line = Line("Cable, per metre", Decimal("2.5"), 199, "none")
        self.assertEqual(line.net, 498)

    def test_takes_the_discount_off_before_tax(self):
        line = Line("Chair", Decimal(2), 10000, discount=Decimal(10))
        self.assertEqual((line.net, line.tax), (18000, 3150))

    def test_credit_note(self):
        invoice = Invoice("A-2", (Line("Desk lamp", Decimal(1), 3999),))
        self.assertEqual(invoice.credit_note("C-2").total, -invoice.total)

    def test_unknown_tax_class(self):
        with self.assertRaises(ValueError):
            Line("Desk lamp", Decimal(1), 3999, "luxury").tax

    def test_text(self):
        text = render(Invoice("A-3", (Line("Desk lamp", Decimal(1), 123456),)))
        self.assertIn("1,234.56", text)
        self.assertIn("Tax, standard", text)


if __name__ == "__main__":
    unittest.main()
