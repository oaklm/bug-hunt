# Ticket list

The list of support tickets, a page at a time, and the CSV export on top of it.

- Newest change first. Tickets with the same time are sorted by number, highest first.
- `GET /tickets?status=open&limit=25&cursor=…` answers `{ tickets, total, next }`. `total` counts every ticket with that status. `next` is the cursor of the following page, or `null` on the last one.
- `limit` goes from 1 to 100 and is 25 without a value.
- Tickets that arrive while somebody reads through the pages do not move the later pages.

Run the tests with `npm test`.
