from dataclasses import dataclass

from .offices import Office

FULL_TIME = (480, 480, 480, 480, 480, 0, 0)


@dataclass(frozen=True)
class Person:
    id: str
    office: Office
    plan: tuple[int, ...] = FULL_TIME  # minutes from Monday to Sunday
