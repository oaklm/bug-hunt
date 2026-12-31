import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createShop } from '../src/shop.js';

const minute = 60 * 1000;
let products;
let loads;
let time;
let shop;
let broken;

beforeEach(() => {
  products = {
    lamp: { names: { en: 'Desk lamp', de: 'Lampe', fr: 'Lampe' }, prices: { USD: 3900, EUR: 3600 }, stock: 4 },
    desk: { names: { en: 'Desk' }, prices: { USD: 20000, EUR: 18000 }, stock: 1 },
  };
  loads = 0;
  time = 1_000_000;
  broken = false;
  const warehouse = {
    async load(id) {
      loads += 1;
      await new Promise((resolve) => setImmediate(resolve));
      if (broken) throw new Error('The warehouse does not answer.');
      return structuredClone(products[id]);
    },
  };
  shop = createShop({ warehouse, now: () => time });
});

const customer = (id, kind, until = time + 365 * 24 * 60 * minute) => ({ id, contract: { kind, until } });
async function price(visitor, id = 'lamp') {
  return (await shop.productPage(id, visitor)).match(/: ([\d.]+ \w+)</)[1];
}

test('everybody sees their own price, whoever came first', async () => {
  const guest = {};
  const trade = { customer: customer('c-1', 'trade') };
  const partner = { customer: customer('c-2', 'partner') };
  const prices = new Map([[guest, '39.00 USD'], [trade, '31.20 USD'], [partner, '25.35 USD']]);
  for (const order of [[guest, trade, partner], [partner, guest, trade], [trade, partner, guest]]) {
    shop.productChanged('lamp');
    for (const visitor of [...order, ...order]) assert.equal(await price(visitor), prices.get(visitor));
  }
});

test('visitors who come at the same moment see their own price', async () => {
  const seen = await Promise.all([
    price({}),
    price({ customer: customer('c-1', 'trade') }),
    price({ customer: customer('c-2', 'partner') }),
    price({ customer: { id: 'c-3' } }),
  ]);
  assert.deepEqual(seen, ['39.00 USD', '31.20 USD', '25.35 USD', '39.00 USD']);
});

test('a contract that has ended does not touch the trade price', async () => {
  const old = { customer: customer('c-9', 'trade', time - 1) };
  assert.equal(await price(old), '39.00 USD');
  assert.equal(await price({ customer: customer('c-1', 'trade') }), '31.20 USD');
  assert.equal(await price(old), '39.00 USD');
});

test('customers with the same price share a page', async () => {
  for (let number = 0; number < 40; number += 1) {
    await shop.productPage('lamp', {});
    await shop.productPage('lamp', { customer: customer(`t-${number}`, 'trade') });
    await shop.productPage('lamp', { customer: customer(`p-${number}`, 'partner', time + number + 1) });
  }
  assert.ok(loads <= 3, `asked the warehouse ${loads} times for 3 different pages`);
});

test('many visitors at the same moment cause one question for each page', async () => {
  await Promise.all(Array.from({ length: 60 }, (_, number) =>
    shop.productPage('lamp', number % 2 ? {} : { customer: customer(`t-${number}`, 'trade') })));
  assert.ok(loads <= 2, `asked the warehouse ${loads} times for 2 different pages`);
});

test('a change shows at once for everybody', async () => {
  const visitors = ['en', 'de', 'fr'].flatMap((language) => ['USD', 'EUR'].flatMap((currency) => [
    { language, currency },
    { language, currency, customer: customer('c-1', 'trade') },
    { language, currency, customer: customer('c-2', 'partner') },
  ]));
  for (const visitor of visitors) await price(visitor);
  products.lamp.prices = { USD: 10000, EUR: 10000 };
  shop.productChanged('lamp');
  for (const visitor of visitors) {
    const expected = { trade: '80.00', partner: '65.00' }[visitor.customer?.contract.kind] ?? '100.00';
    assert.equal(await price(visitor), `${expected} ${visitor.currency}`);
  }
});

test('a change of one product leaves the others alone', async () => {
  await shop.productPage('lamp');
  await shop.productPage('desk');
  const before = loads;
  shop.productChanged('lamp');
  await shop.productPage('desk');
  assert.equal(loads, before);
});

test('pages live for ten minutes, and errors are not kept', async () => {
  broken = true;
  await assert.rejects(shop.productPage('lamp'));
  broken = false;
  assert.equal(await price({}), '39.00 USD');
  const before = loads;
  time += 9 * minute;
  await price({});
  assert.equal(loads, before);
  time += 2 * minute;
  await price({});
  assert.equal(loads, before + 1);
});
