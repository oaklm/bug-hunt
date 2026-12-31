import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createShop } from '../src/shop.js';

let lamp;
let loads;
let time;
let shop;

beforeEach(() => {
  lamp = { names: { en: 'Desk lamp', de: 'Schreibtischlampe' }, prices: { USD: 3900, EUR: 3600 }, stock: 4 };
  loads = 0;
  time = 1_000_000;
  const warehouse = {
    async load() {
      loads += 1;
      return structuredClone(lamp);
    },
  };
  shop = createShop({ warehouse, now: () => time });
});

test('a guest sees the normal price', async () => {
  const page = await shop.productPage('lamp');
  assert.match(page, /Desk lamp/);
  assert.match(page, /Price: 39\.00 USD/);
  assert.match(page, /4 in stock/);
});

test('a trade customer pays less', async () => {
  const customer = { contract: { kind: 'trade', until: time + 1 } };
  assert.match(await shop.productPage('lamp', { customer }), /31\.20 USD/);
});

test('language and currency', async () => {
  assert.match(await shop.productPage('lamp', { language: 'de', currency: 'EUR' }), /Schreibtischlampe[^]*Preis: 36\.00 EUR/);
  assert.match(await shop.productPage('lamp', { language: 'fr' }), /Desk lamp[^]*Prix: 39\.00 USD/);
});

test('many visitors share one page', async () => {
  await Promise.all(Array.from({ length: 50 }, () => shop.productPage('lamp')));
  assert.equal(loads, 1);
  time += 10 * 60 * 1000;
  await shop.productPage('lamp');
  assert.equal(loads, 2);
});

test('a change shows at once', async () => {
  await shop.productPage('lamp');
  lamp.prices.USD = 4500;
  shop.productChanged('lamp');
  assert.match(await shop.productPage('lamp'), /45\.00 USD/);
});
