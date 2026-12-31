import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextRun } from '../src/next.js';
import { createPlanner } from '../src/planner.js';

const next = (rule, zone, after) => new Date(nextRun(rule, zone, Date.parse(after))).toISOString();

test('daily, in winter and in summer', () => {
  assert.equal(next('daily 05:30', 'EST5EDT', '2026-01-14T12:00Z'), '2026-01-15T10:30:00.000Z');
  assert.equal(next('daily 05:30', 'EST5EDT', '2026-07-14T09:00Z'), '2026-07-14T09:30:00.000Z');
  assert.equal(next('daily 07:00', 'CET', '2026-07-14T09:00Z'), '2026-07-15T05:00:00.000Z');
});

test('the same time is not found again', () => {
  assert.equal(next('daily 05:30', 'UTC', '2026-01-14T05:30Z'), '2026-01-15T05:30:00.000Z');
});

test('weekdays and single days', () => {
  assert.equal(next('weekdays 09:00', 'UTC', '2026-01-16T10:00Z'), '2026-01-19T09:00:00.000Z');
  assert.equal(next('friday 09:00', 'UTC', '2026-01-16T10:00Z'), '2026-01-23T09:00:00.000Z');
});

test('a rule with a mistake', () => {
  assert.throws(() => nextRun('daily 24:00', 'UTC', 0), /not valid/);
  assert.throws(() => nextRun('someday 10:00', 'UTC', 0), /not valid/);
});

test('the planner sends what is due, once', () => {
  let time = Date.parse('2026-01-14T00:00Z');
  const sent = [];
  const planner = createPlanner({ send: ({ id }) => sent.push(id), now: () => time });
  planner.add({ id: 'late', rule: 'daily 08:00', zone: 'UTC', text: 'Late shift' });
  planner.add({ id: 'early', rule: 'daily 05:30', zone: 'UTC', text: 'Early shift' });
  assert.deepEqual(planner.list()[0], { id: 'early', text: 'Early shift', next: 'Wed, Jan 14, 05:30' });
  time = Date.parse('2026-01-14T05:31Z');
  planner.tick();
  planner.tick();
  assert.deepEqual(sent, ['early']);
  time = Date.parse('2026-01-18T00:00Z');
  planner.tick();
  assert.deepEqual(sent, ['early', 'late', 'early']);
});
