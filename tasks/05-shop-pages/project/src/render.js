import { priceFor } from './prices.js';

const words = {
  en: { price: 'Price', stock: 'in stock', none: 'sold out' },
  de: { price: 'Preis', stock: 'auf Lager', none: 'ausverkauft' },
  fr: { price: 'Prix', stock: 'en stock', none: 'épuisé' },
};

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

export function renderProduct(product, visitor, now) {
  const text = words[visitor.language];
  const price = (priceFor(product, visitor, now) / 100).toFixed(2);
  return [
    `<h1>${escape(product.names[visitor.language] ?? product.names.en)}</h1>`,
    `<p>${text.price}: ${price} ${visitor.currency}</p>`,
    `<p>${product.stock > 0 ? `${product.stock} ${text.stock}` : text.none}</p>`,
  ].join('\n');
}
