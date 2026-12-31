const cell = (value) => `"${String(value).replaceAll('"', '""')}"`;

// Every ticket with a status as CSV, read through the same pages as the list.
export function exportCsv(api, { status } = {}) {
  const lines = ['number,status,subject'];
  let cursor;
  do {
    const query = { ...(status && { status }), ...(cursor && { cursor }) };
    const { body } = api.getTickets(query);
    for (const ticket of body.tickets) {
      lines.push([ticket.number, ticket.status, cell(ticket.subject)].join(','));
    }
    cursor = body.next;
  } while (cursor);
  return `${lines.join('\n')}\n`;
}
