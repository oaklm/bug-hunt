export const languages = ['en', 'de', 'fr'];
export const currencies = ['USD', 'EUR'];

// What we know about a visitor, with a value for everything that is missing.
export function describe({ language, currency, customer } = {}) {
  return {
    language: languages.includes(language) ? language : 'en',
    currency: currencies.includes(currency) ? currency : 'USD',
    customer: customer ?? null,
  };
}
