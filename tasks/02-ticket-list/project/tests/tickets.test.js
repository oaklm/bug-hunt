import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createApi } from '../src/api.js';
import { exportCsv } from '../src/export.js';
import { createStore } from '../src/store.js';

const ticket = (number, more) => ({
  number,
  status: 'open',
  subject: `Question ${number}`,
  changedAt: 1_000 + number,
  ...more,
});
const some = (count) => Array.from({ length: count }, (_, index) => ticket(index + 1));

test('the first page starts with the newest ticket', () => {
  const { body } = createApi(createStore(some(30))).getTickets({ limit: '3' });
  assert.deepEqual(body.tickets.map((row) => row.number), [30, 29, 28]);
  assert.equal(body.total, 30);
  assert.ok(body.next);
});

test('a short list has one page', () => {
  const { body } = createApi(createStore(some(4))).getTickets();
  assert.equal(body.tickets.length, 4);
  assert.equal(body.next, null);
});

test('a status narrows the list', () => {
  const store = createStore([ticket(1), ticket(2, { status: 'closed' }), ticket(3)]);
  const { body } = createApi(store).getTickets({ status: 'open' });
  assert.deepEqual(body.tickets.map((row) => row.number), [3, 1]);
  assert.equal(body.total, 2);
});

test('refuses values that make no sense', () => {
  const api = createApi(createStore(some(2)));
  assert.equal(api.getTickets({ limit: '0' }).status, 400);
  assert.equal(api.getTickets({ limit: '101' }).status, 400);
  assert.equal(api.getTickets({ status: 'lost' }).status, 400);
  assert.equal(api.getTickets({ cursor: 'abc' }).status, 400);
});

test('the export quotes the subject', () => {
  const store = createStore([ticket(7, { subject: 'The "big" one' })]);
  assert.equal(exportCsv(createApi(store)), 'number,status,subject\n7,open,"The ""big"" one"\n');
});
