import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createLocks } from '../src/locks.js';
import { createSeats } from '../src/seats.js';
import { createMemoryStore } from '../src/store.js';

let mails;
let seats;

beforeEach(async () => {
  mails = [];
  seats = createSeats({ store: createMemoryStore(), sendMail: async (mail) => void mails.push(mail) });
  await seats.addEvent('talk', 2);
});

test('gives out seats until the event is full', async () => {
  assert.equal(await seats.book('talk', 'g1'), 'seat');
  assert.equal(await seats.book('talk', 'g2'), 'seat');
  assert.equal(await seats.book('talk', 'g3'), 'waiting');
  assert.deepEqual(await seats.show('talk'), { seats: 2, guests: ['g1', 'g2'], waiting: ['g3'] });
  assert.deepEqual(mails.map((mail) => mail.kind), ['seat', 'seat', 'waiting']);
});

test('two guests at the same moment', async () => {
  await seats.book('talk', 'g1');
  const answers = await Promise.all([seats.book('talk', 'g2'), seats.book('talk', 'g3')]);
  assert.deepEqual(answers, ['seat', 'waiting']);
});

test('booking twice changes nothing', async () => {
  await seats.book('talk', 'g1');
  assert.equal(await seats.book('talk', 'g1'), 'seat');
  assert.equal(mails.length, 1);
});

test('the first one on the waiting list moves up', async () => {
  for (const guest of ['g1', 'g2', 'g3', 'g4']) await seats.book('talk', guest);
  assert.equal(await seats.cancel('talk', 'g1'), true);
  assert.deepEqual(await seats.show('talk'), { seats: 2, guests: ['g2', 'g3'], waiting: ['g4'] });
  assert.deepEqual(mails.slice(-2).map((mail) => [mail.to, mail.kind]), [['g1', 'cancelled'], ['g3', 'moved']]);
  assert.equal(await seats.cancel('talk', 'g9'), false);
});

test('an event that does not exist', async () => {
  await assert.rejects(seats.book('party', 'g1'), /no event/);
});

test('a lock takes no memory when nobody uses it', async () => {
  const locks = createLocks();
  assert.equal(await locks.run('a', async () => locks.size), 1);
  await assert.rejects(locks.run('a', async () => { throw new Error('no'); }));
  assert.equal(locks.size, 0);
});
