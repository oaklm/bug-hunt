import { createCache } from './cache.js';
import { renderProduct } from './render.js';
import { currencies, describe, languages } from './visitors.js';

const tenMinutes = 10 * 60 * 1000;

const keyOf = (id, language, currency) => JSON.stringify([id, language, currency]);

export function createShop({ warehouse, now = Date.now }) {
  const pages = createCache({ keepFor: tenMinutes, now });

  return {
    productPage(id, visitor) {
      const known = describe(visitor);
      return pages.get(keyOf(id, known.language, known.currency), async () => {
        const product = await warehouse.load(id);
        return renderProduct(product, known, now());
      });
    },
    productChanged(id) {
      for (const language of languages) {
        for (const currency of currencies) pages.drop(keyOf(id, language, currency));
      }
    },
  };
}
