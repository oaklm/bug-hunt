def mark(text, words):
    """Put brackets around some words of a text."""
    pieces = []
    last = 0
    for word in sorted(words, key=lambda one: one.start):
        pieces += [text[last:word.start], "[", text[word.start:word.end], "]"]
        last = word.end
    return "".join(pieces) + text[last:]
