from dataclasses import dataclass

from .index import Index
from .marks import mark
from .query import parse


@dataclass(frozen=True)
class Hit:
    id: str
    marks: int
    text: str


class Library:
    def __init__(self):
        self._texts = {}
        self._index = Index()

    def add(self, id, text):
        """Add a text. One with the same id is replaced."""
        self.remove(id)
        self._texts[id] = text
        self._index.add(id, text)

    def remove(self, id):
        if id in self._texts:
            del self._texts[id]
            self._index.remove(id)

    def text(self, id):
        return self._texts[id]

    def find(self, query):
        phrases = [self._index.find(phrase) for phrase in parse(query)]
        if not phrases:
            return []
        hits = []
        for id in set.intersection(*(set(found) for found in phrases)):
            words = set().union(*(found[id] for found in phrases))
            hits.append(Hit(id, len(words), mark(self._texts[id], words)))
        return sorted(hits, key=lambda hit: (-hit.marks, hit.id))
