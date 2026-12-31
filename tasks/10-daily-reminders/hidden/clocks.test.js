import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextRun } from '../src/next.js';
import { createPlanner } from '../src/planner.js';

const minute = 60_000;
const halfHour = 30 * minute;
const day = 24 * 60 * minute;
const iso = (instant) => new Date(instant).toISOString();
const two = (number) => String(number).padStart(2, '0');

// What the clock on the wall shows, as '2026-03-08 05:30'.
function wall(zone, instant) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(instant);
}

// Watches the clock on the wall for seven days and notes when it shows each
// half hour for the first time.
function watch(zone, middle) {
  const first = new Map();
  const start = Date.parse(`${middle}T00:00Z`) - 3 * day;
  for (let instant = start; instant < start + 7 * day; instant += halfHour) {
    const shown = wall(zone, instant);
    if (!first.has(shown)) first.set(shown, instant);
  }
  return first;
}

const changes = [
  ['EST5EDT', '2025-03-09'], ['EST5EDT', '2025-11-02'], ['EST5EDT', '2026-03-08'],
  ['PST8PDT', '2025-03-09'], ['PST8PDT', '2025-11-02'],
  ['CET', '2025-03-30'], ['CET', '2025-10-26'], ['CET', '2026-03-29'],
];

test('the days from the report', () => {
  const at = (rule, zone, after) => iso(nextRun(rule, zone, Date.parse(after)));
  assert.equal(at('daily 05:30', 'EST5EDT', '2026-03-08T05:00Z'), '2026-03-08T09:30:00.000Z');
  assert.equal(at('daily 08:00', 'EST5EDT', '2026-03-08T05:00Z'), '2026-03-08T12:00:00.000Z');
  assert.equal(at('daily 05:30', 'EST5EDT', '2025-11-02T04:00Z'), '2025-11-02T10:30:00.000Z');
  assert.equal(at('daily 01:15', 'CET', '2026-03-28T23:00Z'), '2026-03-29T00:15:00.000Z');
  assert.equal(at('sunday 05:30', 'EST5EDT', '2026-03-01T11:00Z'), '2026-03-08T09:30:00.000Z');
});

test('every half hour around each change of the clocks', () => {
  for (const [zone, middle] of changes) {
    const first = watch(zone, middle);
    for (const shift of [-1, 0, 1]) {
      const date = iso(Date.parse(`${middle}T00:00Z`) + shift * day).slice(0, 10);
      const midnight = first.get(`${date} 00:00`);
      for (let half = 0; half < 48; half += 1) {
        const time = `${two(half >> 1)}:${half % 2 ? '30' : '00'}`;
        // A time that the clock skips comes one hour later here.
        const later = `${two((half >> 1) + 1)}:${half % 2 ? '30' : '00'}`;
        const expected = first.get(`${date} ${time}`) ?? first.get(`${date} ${later}`);
        assert.equal(iso(nextRun(`daily ${time}`, zone, midnight - 1)), iso(expected), `${zone}, ${date} ${time}`);
      }
    }
  }
});

test('the planner sends each reminder once a day through all changes', () => {
  for (const [zone, middle] of changes) {
    const first = watch(zone, middle);
    let time = first.get(`${iso(Date.parse(`${middle}T00:00Z`) - day).slice(0, 10)} 00:00`) - 1;
    const sent = new Map();
    const planner = createPlanner({ now: () => time, send: ({ id }) => sent.set(id, [...(sent.get(id) ?? []), wall(zone, time)]) });
    const times = ['00:00', '00:30', '01:30', '02:00', '02:30', '03:00', '05:30', '08:00', '23:30'];
    for (const at of times) planner.add({ id: at, rule: `daily ${at}`, zone, text: at });
    const end = first.get(`${iso(Date.parse(`${middle}T00:00Z`) + 2 * day).slice(0, 10)} 00:00`);
    for (time += 1; time < end; time += 10 * minute) planner.tick();
    for (const at of times) {
      const seen = sent.get(at);
      assert.equal(new Set(seen.map((shown) => shown.slice(0, 10))).size, 3, `${zone}, ${middle}, ${at}: ${seen}`);
      assert.equal(seen.length, 3, `${zone}, ${middle}, ${at}: ${seen}`);
      for (const shown of seen) {
        if (first.has(`${shown.slice(0, 10)} ${at}`)) assert.equal(shown.slice(11), at, `${zone}, ${middle}`);
      }
    }
  }
});

test('ordinary days, weekdays and single days', () => {
  const at = (rule, zone, after) => iso(nextRun(rule, zone, Date.parse(after)));
  assert.equal(at('weekdays 05:30', 'EST5EDT', '2026-03-06T11:00Z'), '2026-03-09T09:30:00.000Z');
  assert.equal(at('sunday 05:30', 'EST5EDT', '2026-03-08T11:00Z'), '2026-03-15T09:30:00.000Z');
  assert.equal(at('daily 00:00', 'CET', '2025-12-31T22:59Z'), '2025-12-31T23:00:00.000Z');
  assert.equal(at('daily 23:59', 'PST8PDT', '2026-01-01T07:59Z'), '2026-01-02T07:59:00.000Z');
  assert.equal(at('daily 12:00', 'UTC', '2026-03-29T00:00Z'), '2026-03-29T12:00:00.000Z');
});
