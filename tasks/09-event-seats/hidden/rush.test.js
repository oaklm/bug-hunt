import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSeats } from '../src/seats.js';

const wait = (time) => new Promise((resolve) => setTimeout(resolve, time));

// A store that takes `time` milliseconds for everything. `before` can hold up
// or break single calls.
function slowStore({ time = 2, before = () => {} } = {}) {
  const values = new Map();
  return {
    async read(key) {
      await before('read', key);
      await wait(time);
      return structuredClone(values.get(key));
    },
    async write(key, value) {
      const copy = structuredClone(value);
      await before('write', key, copy);
      await wait(time);
      values.set(key, copy);
    },
  };
}

function setup(options) {
  const mails = [];
  const seats = createSeats({ store: slowStore(options), sendMail: async (mail) => void mails.push(mail) });
  return { seats, mails, sent: (kind) => mails.filter((mail) => mail.kind === kind).map((mail) => mail.to) };
}

const guests = (count) => Array.from({ length: count }, (_, index) => `g${index + 1}`);

// Starts one task after the other, `gap` milliseconds apart, without waiting for any.
async function trickle(items, gap, start) {
  const running = [];
  for (const item of items) {
    running.push(start(item));
    await wait(gap);
  }
  return Promise.all(running);
}

test('a rush: every confirmation is on the list, and nobody is lost', async () => {
  for (const gap of [1, 3, 5]) {
    const { seats, sent } = setup();
    await seats.addEvent('talk', 40);
    const answers = await trickle(guests(90), gap, (guest) => seats.book('talk', guest));
    const saved = await seats.show('talk');
    assert.deepEqual(saved.guests, guests(90).slice(0, 40), `gap ${gap}`);
    assert.deepEqual(saved.waiting, guests(90).slice(40), `gap ${gap}`);
    assert.deepEqual(answers, guests(90).map((_, index) => (index < 40 ? 'seat' : 'waiting')));
    assert.deepEqual(sent('seat').sort(), [...saved.guests].sort());
    assert.deepEqual(sent('waiting').sort(), [...saved.waiting].sort());
  }
});

test('bookings and cancellations at the same time', async () => {
  const { seats, sent } = setup();
  await seats.addEvent('talk', 10);
  const all = guests(60);
  for (const guest of all.slice(0, 10)) await seats.book('talk', guest);
  const steps = all.slice(10).flatMap((guest, index) =>
    (index < 10 ? [['book', guest], ['cancel', all[index]]] : [['book', guest]]));
  await trickle(steps, 2, ([what, guest]) => seats[what]('talk', guest));
  const saved = await seats.show('talk');
  assert.deepEqual([...saved.guests, ...saved.waiting].sort(), all.slice(10).sort());
  assert.equal(saved.guests.length, 10);
  assert.deepEqual([...sent('seat'), ...sent('moved')].sort(), [...all.slice(0, 10), ...saved.guests].sort());
});

test('an impatient guest gets one seat and one mail', async () => {
  const { seats, sent } = setup();
  await seats.addEvent('talk', 5);
  const answers = await trickle(Array(30).fill('g1'), 1, (guest) => seats.book('talk', guest));
  assert.deepEqual(new Set(answers), new Set(['seat']));
  assert.deepEqual((await seats.show('talk')).guests, ['g1']);
  assert.deepEqual(sent('seat'), ['g1']);
});

test('a rush for one event does not hold up another', async () => {
  let open;
  const closed = new Promise((resolve) => { open = resolve; });
  let hold = false;
  const { seats } = setup({ before: (_, key) => (hold && key.includes('big') ? closed : undefined) });
  await seats.addEvent('big', 5);
  await seats.addEvent('small', 5);
  hold = true;
  const rush = guests(20).map((guest) => seats.book('big', guest));
  const small = await Promise.race([seats.book('small', 'g1'), wait(3_000).then(() => 'held up')]);
  open();
  await Promise.all(rush);
  assert.equal(small, 'seat');
});

test('one error of the store does not stop the others', async () => {
  let writes = 0;
  const { seats, sent } = setup({
    before(what, key, value) {
      if (what !== 'write' || value.guests.length === 0) return;
      writes += 1;
      if (writes === 3) throw new Error('The database is away.');
    },
  });
  await seats.addEvent('talk', 8);
  const results = await trickle(guests(12), 1, (guest) => seats.book('talk', guest).catch(() => 'error'));
  assert.equal(results.filter((result) => result === 'error').length, 1);
  assert.equal(results[2], 'error');
  const saved = await seats.show('talk');
  assert.equal(saved.guests.length + saved.waiting.length, 11);
  assert.ok(!sent('seat').includes('g3'));
  assert.equal(await seats.book('talk', 'g3'), 'waiting');
});
