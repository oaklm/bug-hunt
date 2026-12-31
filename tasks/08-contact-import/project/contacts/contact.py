class Contact:
    def __init__(self):
        self.name = ""
        # Dictionaries keep the order and hold every value once.
        self._emails = {}
        self._phones = {}

    @property
    def emails(self):
        return list(self._emails)

    @property
    def phones(self):
        return list(self._phones)

    def add(self, name, emails, phones):
        self.name = self.name or name
        self._emails.update(dict.fromkeys(emails))
        self._phones.update(dict.fromkeys(phones))

    def as_dict(self):
        return {"name": self.name, "emails": self.emails, "phones": self.phones}
