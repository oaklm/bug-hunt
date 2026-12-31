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
const some = (count, more = () => ({})) =>
  Array.from({ length: count }, (_, index) => ticket(index + 1, more(index + 1)));

// Reads every page and returns the numbers in the order they came.
function walk(api, query, between = () => {}) {
  const pages = [];
  let cursor;
  do {
    const { status, body } = api.getTickets({ ...query, ...(cursor && { cursor }) });
    assert.equal(status, 200);
    pages.push(body.tickets.map((row) => row.number));
    cursor = body.next;
    assert.ok(pages.length < 1_000, 'the pages never end');
    between();
  } while (cursor);
  return pages;
}
const down = (count) => Array.from({ length: count }, (_, index) => count - index);

test('the export has every ticket that the counter counts', () => {
  const api = createApi(createStore(some(312)));
  const rows = exportCsv(api).trim().split('\n').slice(1);
  assert.equal(rows.length, 312);
  assert.deepEqual(rows.map((row) => Number(row.split(',')[0])), down(312));
});

test('every page size shows each ticket once and in order', () => {
  const api = createApi(createStore(some(24)));
  for (let limit = 1; limit <= 26; limit += 1) {
    const pages = walk(api, { limit: String(limit) });
    assert.deepEqual(pages.flat(), down(24), `limit ${limit}`);
    assert.equal(pages.length, Math.ceil(24 / limit), `limit ${limit} has no empty page`);
  }
});

test('tickets that changed at the same time are not lost or repeated', () => {
  const api = createApi(createStore(some(23, (n) => ({ changedAt: 5_000 + Math.floor(n / 7) }))));
  for (const limit of [1, 2, 3, 5, 7, 10]) {
    assert.deepEqual(walk(api, { limit: String(limit) }).flat(), down(23), `limit ${limit}`);
  }
});

test('a status keeps its own pages', () => {
  const store = createStore(some(40, (n) => ({ status: n % 3 ? 'open' : 'closed' })));
  const closed = down(40).filter((n) => n % 3 === 0);
  assert.deepEqual(walk(createApi(store), { status: 'closed', limit: '4' }).flat(), closed);
  assert.equal(exportCsv(createApi(store), { status: 'closed' }).trim().split('\n').length, closed.length + 1);
});

test('new tickets do not move the later pages', () => {
  const store = createStore(some(20));
  let number = 100;
  const seen = walk(createApi(store), { limit: '6' }, () => store.add(ticket((number += 1))));
  assert.deepEqual(seen.flat(), down(20));
});

test('an empty list has one empty page', () => {
  assert.deepEqual(walk(createApi(createStore()), {}), [[]]);
});
