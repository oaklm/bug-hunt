from .lines import LineBuffer
from .message import parse


class FeedClient:
    def __init__(self, connect, inbox, max_failures=5):
        self._connect = connect
        self._inbox = inbox
        self._max_failures = max_failures

    def run(self):
        """Read until the server closes the line. Connects again after a break."""
        buffer = LineBuffer()
        failures = 0
        while True:
            try:
                for data in self._connect(self._inbox.last_id):
                    failures = 0
                    self._take(buffer.add(data))
                self._take(buffer.finish())
                return
            except ConnectionError:
                buffer.clear()
                failures += 1
                if failures > self._max_failures:
                    raise

    def _take(self, lines):
        for line in lines:
            if not line.strip():
                continue
            try:
                self._inbox.put(parse(line))
            except ValueError:
                self._inbox.skipped += 1
