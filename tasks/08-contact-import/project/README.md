# Contact import

Reads contact lists (CSV with the columns `name`, `email` and `phone`) into one book.

- A row joins the oldest contact that shares an e-mail address or a phone number with it. Otherwise it becomes a new contact.
- Two contacts that are already in the book are never joined, also when a later row fits both.
- Capital letters in an address do not matter. A cell can hold several values with `;` between them.
- Two phone numbers are the same when their last nine digits are the same, so `+44 20 7946 0018` is `020 7946 0018`. Shorter numbers have to be equal.
- A contact keeps the first name it had and every address and number in the order they came, as digits only.

`python3 -m contacts <file.csv>` prints the result as JSON. Run the tests with `python3 -m unittest`.
