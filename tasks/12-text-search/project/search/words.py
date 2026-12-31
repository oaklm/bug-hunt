import re
from dataclasses import dataclass

WORD = re.compile(r"\w+")


@dataclass(frozen=True)
class Word:
    key: str  # the form in which words are compared
    start: int
    end: int


def words_in(text):
    """The words of a text and where they stand in it."""
    return [Word(found.group().casefold(), found.start(), found.end()) for found in WORD.finditer(text)]
