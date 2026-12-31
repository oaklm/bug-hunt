# Invoicing

Works out the invoices of a small web shop.

- Amounts are whole cents (`int`). Quantities, discounts and tax rates are `Decimal`.
- Half a cent rounds up, as our terms say: 12.5 cents become 13.
- Discount and tax are worked out for each line. The invoice adds up its lines.
- A credit note is the exact mirror of its invoice: every amount is the same, with a minus sign.

Run the tests with `python3 -m unittest`.
