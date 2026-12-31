import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOrders } from '../src/orders.js';
import { createProvider } from '../src/provider.js';

// Answers with each value in turn. An Error means that no answer came.
function setup(...answers) {
  const requests = [];
  const waited = [];
  const provider = createProvider({
    async send(request) {
      requests.push(request);
      const answer = answers.shift();
      if (answer instanceof Error) throw answer;
      return answer;
    },
    sleep: async (time) => void waited.push(time),
  });
  const orders = createOrders(provider);
  orders.add('o-1', 16000);
  return { orders, requests, waited };
}
const paid = (id) => ({ status: 201, body: { id } });

test('a payment', async () => {
  const { orders, requests } = setup(paid('p-1'));
  await orders.pay('o-1', 'card-1', 8000);
  assert.deepEqual(orders.show('o-1'), { paid: 8000, open: 8000, payments: 1, unclear: false });
  assert.equal(requests[0].path, '/payments');
  assert.deepEqual(JSON.parse(requests[0].body), { reference: 'o-1', card: 'card-1', amount: 8000 });
  assert.ok(requests[0].headers['Idempotency-Key']);
});

test('asks again while the provider has trouble', async () => {
  const { orders, waited } = setup({ status: 503 }, { status: 429 }, paid('p-1'));
  assert.equal(await orders.pay('o-1', 'card-1', 8000), 'p-1');
  assert.deepEqual(waited, [500, 2_000]);
});

test('a refused card is not tried again', async () => {
  const { orders, requests } = setup({ status: 402 });
  await assert.rejects(orders.pay('o-1', 'card-1', 8000), { name: 'Refused' });
  assert.equal(requests.length, 1);
  assert.equal(orders.show('o-1').payments, 0);
});

test('without a clear answer a person has to look at the order', async () => {
  const { orders, requests } = setup(...Array.from({ length: 4 }, () => new Error('timeout')), paid('p-1'));
  await assert.rejects(orders.pay('o-1', 'card-1', 8000), { name: 'Unclear' });
  assert.equal(requests.length, 4);
  await assert.rejects(orders.pay('o-1', 'card-1', 8000), /look at this order/);
});

test('gives a part back', async () => {
  const { orders } = setup(paid('p-1'), { status: 201, body: { id: 'r-1' } });
  await orders.pay('o-1', 'card-1', 8000);
  await orders.giveBack('o-1', 'p-1', 3000);
  assert.equal(orders.show('o-1').paid, 5000);
  await assert.rejects(orders.giveBack('o-1', 'p-1', 5001), /not that much/);
});
