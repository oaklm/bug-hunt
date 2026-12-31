class LineBuffer:
    """Collects what comes in and gives it back line by line."""

    def __init__(self):
        self._rest = ""

    def add(self, data):
        """Take the next piece. Returns every line that is complete now."""
        self._rest += data.decode("utf-8", errors="replace")
        *lines, self._rest = self._rest.split("\n")
        return lines

    def finish(self):
        """What is left when the server has closed the line."""
        rest, self._rest = self._rest, ""
        return [rest] if rest else []

    def clear(self):
        self._rest = ""
