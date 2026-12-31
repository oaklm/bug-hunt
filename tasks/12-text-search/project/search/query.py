import re

from .words import words_in

PART = re.compile(r'"([^"]*)"|([^\s"]+)')


def parse(query):
    """A list of phrases. A single word is a phrase of one."""
    phrases = []
    for quoted, single in PART.findall(query):
        keys = [word.key for word in words_in(quoted or single)]
        if quoted:
            phrases.append(keys)
        else:
            phrases.extend([key] for key in keys)
    return [phrase for phrase in phrases if phrase]
