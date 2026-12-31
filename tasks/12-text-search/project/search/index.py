from .words import words_in


class Index:
    """Knows for each word in which texts it stands, and as which word there."""

    def __init__(self):
        self._words = {}
        self._places = {}

    def add(self, id, text):
        self._words[id] = words_in(text)
        for place, word in enumerate(self._words[id]):
            self._places.setdefault(word.key, {}).setdefault(id, []).append(place)

    def remove(self, id):
        for word in self._words.pop(id):
            texts = self._places.get(word.key)
            if texts:
                texts.pop(id, None)
                if not texts:
                    del self._places[word.key]

    def find(self, phrase):
        """Every text with the phrase, and the words in it that belong to one."""
        found = {}
        for id, places in self._places.get(phrase[0], {}).items():
            words = self._words[id]
            for place in places:
                part = words[place:place + len(phrase)]
                if [word.key for word in part] == phrase:
                    found.setdefault(id, set()).update(part)
        return found
