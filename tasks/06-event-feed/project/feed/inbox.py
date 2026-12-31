class Inbox:
    """The messages in the order they came, each of them once."""

    def __init__(self):
        self.messages = []
        self.skipped = 0
        self._ids = set()

    @property
    def last_id(self):
        return self.messages[-1].id if self.messages else 0

    def put(self, message):
        if message.id not in self._ids:
            self._ids.add(message.id)
            self.messages.append(message)
