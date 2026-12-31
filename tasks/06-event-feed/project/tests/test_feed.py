import json
import unittest

from feed import FeedClient, Inbox


def line(number, text):
    return json.dumps({"id": number, "from": "guest", "text": text}, ensure_ascii=False).encode() + b"\n"


class FeedTest(unittest.TestCase):
    def read(self, *connections):
        """Runs the client. An exception among the pieces breaks the connection."""
        self.asked = []
        waiting = list(connections)

        def connect(last_id):
            self.asked.append(last_id)
            for piece in waiting.pop(0):
                if isinstance(piece, Exception):
                    raise piece
                yield piece

        inbox = Inbox()
        FeedClient(connect, inbox).run()
        return inbox

    def test_messages_in_one_piece(self):
        inbox = self.read([line(1, "Hello") + line(2, "Caf\u00e9 at noon?")])
        self.assertEqual([message.text for message in inbox.messages], ["Hello", "Caf\u00e9 at noon?"])

    def test_a_line_in_several_pieces(self):
        data = line(1, "Hello there")
        inbox = self.read([data[:9], data[9:20], data[20:]])
        self.assertEqual(inbox.messages[0].text, "Hello there")

    def test_connects_again_after_a_break(self):
        inbox = self.read(
            [line(1, "One"), line(2, "Two")[:12], ConnectionResetError()],
            [line(2, "Two"), line(3, "Three")],
        )
        self.assertEqual([message.id for message in inbox.messages], [1, 2, 3])
        self.assertEqual(self.asked, [0, 1])

    def test_skips_what_is_not_a_message(self):
        inbox = self.read([b"\n\nnonsense\n", line(1, "Hello"), b'{"id": 2}\n'])
        self.assertEqual((len(inbox.messages), inbox.skipped), (1, 2))

    def test_last_message_without_line_break(self):
        self.assertEqual(self.read([line(1, "Bye").rstrip()]).messages[0].text, "Bye")

    def test_gives_up_in_the_end(self):
        with self.assertRaises(ConnectionError):
            self.read(*[[ConnectionResetError()]] * 6)


if __name__ == "__main__":
    unittest.main()
