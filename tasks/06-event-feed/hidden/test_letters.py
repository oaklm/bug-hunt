import json
import unittest

from feed import FeedClient, Inbox

# Characters of one, two, three and four bytes.
TEXT = "K\u00f6nnen wir umziehen? \u20ac 20 \u2013 \u65e5\u672c \U0001f600\U0001f33f!"


def line(number, text):
    return json.dumps({"id": number, "from": "guest", "text": text}, ensure_ascii=False).encode() + b"\n"


def read(*connections):
    waiting = list(connections)
    asked = []

    def connect(last_id):
        asked.append(last_id)
        for piece in waiting.pop(0):
            if isinstance(piece, Exception):
                raise piece
            yield piece

    inbox = Inbox()
    FeedClient(connect, inbox).run()
    return inbox, asked


class LettersTest(unittest.TestCase):
    def assertTexts(self, inbox, *texts):
        self.assertEqual([message.text for message in inbox.messages], list(texts))
        self.assertEqual(inbox.skipped, 0)

    def test_two_pieces_cut_anywhere(self):
        data = line(1, TEXT) + line(2, TEXT)
        for cut in range(1, len(data)):
            inbox, _ = read([data[:cut], data[cut:]])
            self.assertTexts(inbox, TEXT, TEXT)

    def test_small_pieces(self):
        data = line(1, TEXT) + line(2, "Bye") + line(3, TEXT)
        for size in (1, 2, 3, 5):
            pieces = [data[start:start + size] for start in range(0, len(data), size)]
            self.assertTexts(read(pieces)[0], TEXT, "Bye", TEXT)

    def test_last_message_without_line_break(self):
        data = line(1, TEXT).rstrip(b"\n")
        for cut in range(1, len(data)):
            self.assertTexts(read([data[:cut], data[cut:]])[0], TEXT)

    def test_a_break_anywhere_loses_nothing(self):
        first, second = line(1, "Hello"), line(2, TEXT)
        for cut in range(len(second)):
            inbox, asked = read(
                [first, second[:cut], ConnectionResetError()],
                [second[:30], second[30:], line(3, "\u00e9")],
            )
            self.assertTexts(inbox, "Hello", TEXT, "\u00e9")
            self.assertEqual(asked, [0, 1])


class StillWorksTest(unittest.TestCase):
    def test_invalid_bytes_do_not_stop_the_feed(self):
        broken = b'{"id": 1, "from": "guest", "text": "a\xffb"}\n'
        inbox, _ = read([broken + line(2, "Fine")])
        self.assertEqual([message.text for message in inbox.messages], ["a\ufffdb", "Fine"])

    def test_other_line_breaks_belong_to_the_message(self):
        for mark in ("\u2028", "\u2029", "\u0085"):
            text = f"one{mark}two"
            inbox, _ = read([line(1, text), line(2, "Next")])
            self.assertEqual([message.text for message in inbox.messages], [text, "Next"])

    def test_empty_lines_and_nonsense(self):
        inbox, _ = read([b"\n\r\n", b"what?\n[1]\n", line(1, "Hello"), b"\n"])
        self.assertEqual((len(inbox.messages), inbox.skipped), (1, 2))

    def test_a_message_that_comes_twice_counts_once(self):
        inbox, _ = read([line(1, "One"), ConnectionResetError()], [line(1, "One"), line(2, "Two")])
        self.assertEqual([message.id for message in inbox.messages], [1, 2])


if __name__ == "__main__":
    unittest.main()
