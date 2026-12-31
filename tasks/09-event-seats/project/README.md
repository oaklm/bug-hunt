# Event seats

Gives out the seats of events and keeps a waiting list.

- `createSeats({ store, sendMail })` returns `addEvent`, `book`, `cancel` and `show`.
- `book(event, guest)` answers `seat` or `waiting`. Whoever comes first gets the seat, and the waiting list has the same order.
- Every answer is sent by mail once it is saved. A guest who books twice keeps the first answer and gets no second mail.
- When a guest with a seat cancels, the first one on the waiting list gets it, and a mail.
- The store is a small database on the network. It only knows `read(key)` and `write(key, value)`, and both take a moment.
- There can be thousands of events. A rush for one of them must not hold up the others.

Run the tests with `npm test`.
