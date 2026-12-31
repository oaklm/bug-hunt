// The tickets, in memory. The real table answers the same two questions.

const newestFirst = (a, b) => b.changedAt - a.changedAt || b.number - a.number;

const isAfter = (ticket, place) =>
  ticket.changedAt < place.changedAt ||
  (ticket.changedAt === place.changedAt && ticket.number < place.number);

export function createStore(tickets = []) {
  const rows = [...tickets];
  const withStatus = (status) => rows.filter((row) => !status || row.status === status);

  return {
    add(ticket) {
      rows.push(ticket);
    },
    count({ status } = {}) {
      return withStatus(status).length;
    },
    // Up to `limit` tickets that come after a place in the list.
    find({ status, after, limit }) {
      return withStatus(status)
        .filter((row) => !after || isAfter(row, after))
        .sort(newestFirst)
        .slice(0, limit);
    },
  };
}
