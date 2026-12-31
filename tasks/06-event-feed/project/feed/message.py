import json
from dataclasses import dataclass


@dataclass(frozen=True)
class Message:
    id: int
    sender: str
    text: str


def parse(line):
    """The message in a line. Raises ValueError when there is none."""
    data = json.loads(line)
    try:
        return Message(int(data["id"]), str(data["from"]), str(data["text"]))
    except (KeyError, TypeError) as error:
        raise ValueError(f"not a message: {error}") from None
