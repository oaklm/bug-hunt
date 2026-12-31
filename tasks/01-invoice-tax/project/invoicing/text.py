from .money import show


def render(invoice):
    """The invoice as plain text, for the e-mail."""
    rows = [f"Invoice {invoice.number}", ""]
    for line in invoice.lines:
        rows.append(f"{line.quantity} x {line.text:<30}{show(line.net):>12}")
    rows.append("")
    rows.append(f"{'Net':<34}{show(invoice.net):>12}")
    for tax_class, tax in invoice.tax_by_class().items():
        rows.append(f"{'Tax, ' + tax_class:<34}{show(tax):>12}")
    rows.append(f"{'Total':<34}{show(invoice.total):>12}")
    return "\n".join(rows)
