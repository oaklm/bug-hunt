import { randomUUID } from 'node:crypto';

export function post(path, body) {
  return {
    method: 'POST',
    path,
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': randomUUID(),
    },
    body: JSON.stringify(body),
  };
}
