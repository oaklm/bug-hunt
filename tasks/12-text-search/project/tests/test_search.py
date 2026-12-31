import unittest

from search import Library


class SearchTest(unittest.TestCase):
    def setUp(self):
        self.library = Library()
        self.library.add("monday", "Daily soup, fresh bread. The soup is hot.")
        self.library.add("tuesday", "Fresh salad and a soup")
        self.library.add("wednesday", "Caf\u00e9 cr\u00e8me")

    def found(self, query):
        return [(hit.id, hit.text) for hit in self.library.find(query)]

    def test_marks_every_word(self):
        self.assertEqual(self.found("SOUP"), [
            ("monday", "Daily [soup], fresh bread. The [soup] is hot."),
            ("tuesday", "Fresh salad and a [soup]"),
        ])

    def test_all_words_have_to_be_there(self):
        self.assertEqual(self.found("soup salad"), [("tuesday", "Fresh [salad] and a [soup]")])
        self.assertEqual(self.found("soup pizza"), [])

    def test_words_next_to_each_other(self):
        self.assertEqual(self.found('"fresh bread"'), [("monday", "Daily soup, [fresh] [bread]. The soup is hot.")])
        self.assertEqual(self.found('"bread fresh"'), [])

    def test_accents_matter(self):
        self.assertEqual(self.found("caf\u00e9"), [("wednesday", "[Caf\u00e9] cr\u00e8me")])
        self.assertEqual(self.found("cafe"), [])

    def test_remove_and_replace(self):
        self.library.remove("monday")
        self.library.add("tuesday", "Closed")
        self.assertEqual(self.found("soup"), [])
        self.assertEqual(self.library.text("tuesday"), "Closed")

    def test_empty_query(self):
        self.assertEqual(self.found(' "" ?'), [])


if __name__ == "__main__":
    unittest.main()
