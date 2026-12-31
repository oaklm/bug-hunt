"""Brings addresses and numbers into one form."""


def split_cell(cell):
    return [part.strip() for part in (cell or "").split(";") if part.strip()]


def clean_email(text):
    return text.strip().lower()


def clean_phone(text):
    """Only the digits. `00` in front means the same as `+`."""
    digits = "".join(char for char in text if char in "0123456789")
    return digits.removeprefix("00")


def same_phone(one, other):
    """With or without the country in front, the last nine digits decide."""
    return one[-9:] == other[-9:]
