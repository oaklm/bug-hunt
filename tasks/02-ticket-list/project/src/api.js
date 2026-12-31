import { ticketPage } from './pages.js';

const statuses = new Set(['open', 'waiting', 'closed']);

const problem = (error) => ({ status: 400, body: { error } });

export function createApi(store) {
  return {
    // `query` holds the values from the address, so all of them are text.
    getTickets(query = {}) {
      const limit = query.limit === undefined ? 25 : Number(query.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return problem('The limit has to be a number from 1 to 100.');
      }
      if (query.status !== undefined && !statuses.has(query.status)) {
        return problem('This status does not exist.');
      }
      try {
        return { status: 200, body: ticketPage(store, { ...query, limit }) };
      } catch (error) {
        if (error instanceof RangeError) return problem(error.message);
        throw error;
      }
    },
  };
}
