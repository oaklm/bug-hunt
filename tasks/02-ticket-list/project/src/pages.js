import { decodeCursor, encodeCursor } from './cursor.js';

export function ticketPage(store, { status, limit, cursor }) {
  // One more than we show tells us whether there is another page.
  const rows = store.find({
    status,
    after: cursor ? decodeCursor(cursor) : null,
    limit: limit + 1,
  });
  const last = rows.at(-1);
  return {
    tickets: rows.slice(0, limit),
    total: store.count({ status }),
    next: rows.length > limit ? encodeCursor(last) : null,
  };
}
