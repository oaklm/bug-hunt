# Text search

Finds words in a collection of short texts and marks them.

- `Library` has `add(id, text)`, `remove(id)`, `text(id)` and `find(query)`.
- A query finds the texts that have all of its words. Words between quotes have to stand next to each other: `"daily soup" fresh`.
- Capital letters do not matter. Accents do: `resume` and `résumé` are two different words.
- A hit shows the whole text with `[` and `]` around each word that was found. Everything else in it stays as it was. The text with the most marks comes first.
- `text(id)` gives a text back exactly as it was added. Another program compares check sums with it.

Run the tests with `python3 -m unittest`.
