from .balance import month_balance


def show(minutes, sign=False):
    """480 becomes 8:00, and with a sign +8:00."""
    mark = "-" if minutes < 0 else "+" if sign and minutes > 0 else ""
    return f"{mark}{abs(minutes) // 60}:{abs(minutes) % 60:02d}"


def month_sheet(calendar, people, work, year, month, office=None):
    chosen = [person for person in people if office in (None, person.office.name)]
    rows = [f"{'Office':<12}{'Person':<8}{'Due':>8}{'Worked':>8}{'Balance':>9}"]
    for person in sorted(chosen, key=lambda one: (one.office.name, one.id)):
        balance = month_balance(calendar, person, work.get(person.id, {}), year, month)
        rows.append(
            f"{person.office.name:<12}{person.id:<8}{show(balance.due):>8}"
            f"{show(balance.worked):>8}{show(balance.difference, sign=True):>9}"
        )
    return "\n".join(rows)
