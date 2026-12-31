import unicodedata
import unittest

from search import Library


def apart(text):
    """The same text with every accent as a character of its own."""
    return unicodedata.normalize("NFD", text)


def together(text):
    return unicodedata.normalize("NFC", text)


MENU = "Caf\u00e9 cr\u00e8me, pur\u00e9e and R\u00f6sti bread. Our caf\u00e9 is open."


class AccentsTest(unittest.TestCase):
    def setUp(self):
        self.library = Library()
        self.library.add("a", together(MENU))
        self.library.add("b", apart(MENU))
        self.library.add("c", "A cafe without an accent")

    def found(self, query):
        return {hit.id: hit.text for hit in self.library.find(query)}

    def test_finds_both_ways_to_write_an_accent(self):
        for word in ("caf\u00e9", "CAF\u00c9", "cr\u00e8me", "pur\u00e9e", "R\u00d6STI"):
            for query in (together(word), apart(word)):
                self.assertEqual(set(self.found(query)), {"a", "b"}, ascii(query))

    def test_accents_matter(self):
        self.assertEqual(set(self.found("cafe")), {"c"})
        self.assertEqual(self.found("creme"), {})
        self.assertEqual(self.found("e"), {})

    def test_marks_stand_around_the_whole_word(self):
        marked = "[Caf\u00e9] cr\u00e8me, pur\u00e9e and R\u00f6sti bread. Our [caf\u00e9] is open."
        self.assertEqual(self.found("caf\u00e9"), {"a": together(marked), "b": apart(marked)})

    def test_marks_after_many_accents_stand_in_the_right_place(self):
        marked = "Caf\u00e9 cr\u00e8me, pur\u00e9e and R\u00f6sti [bread]. Our caf\u00e9 is [open]."
        self.assertEqual(self.found("open bread"), {"a": together(marked), "b": apart(marked)})

    def test_words_next_to_each_other(self):
        marked = "[Caf\u00e9] [cr\u00e8me], [pur\u00e9e] and R\u00f6sti bread. Our caf\u00e9 is open."
        for query in (together('"caf\u00e9 cr\u00e8me pur\u00e9e"'), apart('"caf\u00e9 cr\u00e8me pur\u00e9e"')):
            self.assertEqual(self.found(query), {"a": together(marked), "b": apart(marked)})

    def test_two_accents_on_one_letter(self):
        self.library.add("d", apart("B\u00fan ch\u1ea3, ph\u1edf and t\u1ea7u"))
        self.assertEqual(self.found("ph\u1edf"), {"d": apart("B\u00fan ch\u1ea3, [ph\u1edf] and t\u1ea7u")})
        self.assertEqual(self.found("t\u1ea7u"), {"d": apart("B\u00fan ch\u1ea3, ph\u1edf and [t\u1ea7u]")})


class StillWorksTest(unittest.TestCase):
    def test_texts_come_back_exactly_as_they_were(self):
        library = Library()
        for number, text in enumerate((together(MENU), apart(MENU), "e\u0301 \u00e9 \u212b \ufb01sh\r\n\t ")):
            library.add(str(number), text)
            self.assertEqual(library.text(str(number)).encode(), text.encode())

    def test_order_of_the_hits(self):
        library = Library()
        library.add("x", "soup")
        library.add("y", "soup and soup")
        library.add("w", "soup")
        self.assertEqual([hit.id for hit in library.find("soup")], ["y", "w", "x"])
        self.assertEqual(library.find("soup")[0].marks, 2)

    def test_remove_and_replace(self):
        library = Library()
        library.add("x", apart(MENU))
        library.add("x", "Closed today")
        self.assertEqual(library.find("caf\u00e9"), [])
        self.assertEqual([hit.text for hit in library.find("TODAY")], ["Closed [today]"])
        library.remove("x")
        self.assertEqual(library.find("closed"), [])


if __name__ == "__main__":
    unittest.main()
