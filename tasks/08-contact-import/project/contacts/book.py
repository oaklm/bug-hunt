from .clean import same_phone
from .contact import Contact


class ContactBook:
    """All contacts, oldest first."""

    def __init__(self):
        self.contacts = []
        self._by_email = {}

    def add(self, name, emails, phones):
        """Put one row into the book. Returns True when it made a new contact."""
        place = self._find(emails, phones)
        is_new = place is None
        if is_new:
            place = len(self.contacts)
            self.contacts.append(Contact())
        self.contacts[place].add(name, emails, phones)
        for email in emails:
            self._by_email[email] = place
        return is_new

    def _find(self, emails, phones):
        """The place of the oldest contact that fits, or None."""
        places = [self._by_email[email] for email in emails if email in self._by_email]
        if phones:
            for place, contact in enumerate(self.contacts):
                if any(same_phone(phone, known) for phone in phones for known in contact.phones):
                    places.append(place)
                    break
        return min(places, default=None)
