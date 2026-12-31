// A cursor names a place in the list: the time and the number of a ticket.

export function encodeCursor({ changedAt, number }) {
  return Buffer.from(JSON.stringify([changedAt, number])).toString('base64url');
}

export function decodeCursor(text) {
  try {
    const [changedAt, number] = JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));
    if (Number.isFinite(changedAt) && Number.isFinite(number)) return { changedAt, number };
  } catch {
    // Falls through to the error below.
  }
  throw new RangeError('This cursor is not valid.');
}
