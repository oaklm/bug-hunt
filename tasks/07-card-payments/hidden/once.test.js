import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOrders } from '../src/orders.js';
import { createProvider } from '../src/provider.js';

// A provider that follows its manual. `trouble` says what happens to each
// request in turn: 'lost' (carried out, but the answer never arrives),
// 'missed' (never arrived) or a status such as 503.
function setup({ trouble = [], refuse = () => false } = {}) {
  const seen = new Map();
  const moved = [];
  let requests = 0;

  function carryOut({ path, body }) {
    const data = JSON.parse(body);
    if (path === '/payments' && refuse(data.card)) return { status: 402, body: { error: 'refused' } };
    moved.push({ path, amount: data.amount });
    return { status: 201, body: { id: `x-${moved.length}` } };
  }

  const provider = createProvider({
    async send(request) {
      requests += 1;
      const now = trouble.shift();
      if (now === 'missed') throw new Error('timeout');
      if (typeof now === 'number') return { status: now, body: {} };
      const headers = Object.fromEntries(Object.entries(request.headers).map(([name, value]) => [name.toLowerCase(), value]));
      const key = headers['idempotency-key'];
      assert.ok(typeof key === 'string' && key.length > 0 && key.length <= 64, 'the key is missing or too long');
      if (!seen.has(key)) seen.set(key, carryOut(request));
      if (now === 'lost') throw new Error('timeout');
      return seen.get(key);
    },
    sleep: async () => {},
  });
  const orders = createOrders(provider);
  orders.add('o-1', 16000);
  orders.add('o-2', 16000);
  return { orders, moved, count: () => requests };
}
const amounts = (moved) => moved.map((one) => one.amount);

test('a payment whose answer got lost is made once', async () => {
  for (const trouble of [['lost'], ['lost', 'lost'], ['lost', 503, 'missed'], [503, 'lost'], ['missed', 'lost', 429]]) {
    const { orders, moved } = setup({ trouble: [...trouble] });
    await orders.pay('o-1', 'card-1', 8000);
    assert.deepEqual(amounts(moved), [8000], String(trouble));
    assert.deepEqual(orders.show('o-1'), { paid: 8000, open: 8000, payments: 1, unclear: false });
  }
});

test('money is given back once', async () => {
  const { orders, moved } = setup({ trouble: [undefined, 'lost', 'lost'] });
  const payment = await orders.pay('o-1', 'card-1', 8000);
  await orders.giveBack('o-1', payment, 3000);
  assert.deepEqual(amounts(moved), [8000, 3000]);
  assert.equal(orders.show('o-1').paid, 5000);
});

test('two parts with the same amount are two payments', async () => {
  const { orders, moved } = setup({ trouble: ['lost', undefined, 'lost'] });
  const first = await orders.pay('o-1', 'card-1', 8000);
  const second = await orders.pay('o-1', 'card-1', 8000);
  assert.notEqual(first, second);
  assert.deepEqual(amounts(moved), [8000, 8000]);
  assert.equal(orders.show('o-1').open, 0);
});

test('the same amount can be given back twice', async () => {
  const { orders, moved } = setup();
  const payment = await orders.pay('o-1', 'card-1', 8000);
  await orders.giveBack('o-1', payment, 2000);
  await orders.giveBack('o-1', payment, 2000);
  assert.deepEqual(amounts(moved), [8000, 2000, 2000]);
  assert.equal(orders.show('o-1').paid, 4000);
});

test('several payments at the same moment', async () => {
  const { orders, moved } = setup();
  await Promise.all(['o-1', 'o-1', 'o-2'].map((order) => orders.pay(order, 'card-1', 500)));
  assert.deepEqual(amounts(moved), [500, 500, 500]);
  assert.equal(orders.show('o-1').payments, 2);
});

test('a customer can pay after the card was refused', async () => {
  let empty = true;
  const { orders, moved } = setup({ refuse: () => empty });
  await assert.rejects(orders.pay('o-1', 'card-1', 8000), { name: 'Refused' });
  empty = false;
  await orders.pay('o-1', 'card-1', 8000);
  assert.deepEqual(amounts(moved), [8000]);
});

test('still asks four times and then stops', async () => {
  const good = setup({ trouble: ['missed', 500, 429] });
  await good.orders.pay('o-1', 'card-1', 100);
  assert.equal(good.count(), 4);
  const bad = setup({ trouble: ['missed', 'missed', 503, 'missed', 'missed'] });
  await assert.rejects(bad.orders.pay('o-1', 'card-1', 100), { name: 'Unclear' });
  assert.equal(bad.count(), 4);
  assert.equal(bad.orders.show('o-1').unclear, true);
});
