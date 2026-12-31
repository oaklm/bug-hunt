# Shop pages

Builds the product pages of a shop.

- `createShop({ warehouse, now })` returns `productPage(id, visitor)` and `productChanged(id)`.
- A visitor has a `language`, a `currency` and, when signed in, a `customer`. Without a value the page is in English and in US dollars.
- A customer can have a contract, `{ kind: 'trade' | 'partner', until }`. Trade customers pay 20% less, partners 35% less. After `until` (milliseconds) the normal price counts again.
- The warehouse system is slow. So visitors who get to see the same page share one copy for ten minutes, and the warehouse is asked once for it, even when many visitors come at the same moment.
- `productChanged(id)` is called after every change in the back office. From then on everybody sees the new version.

Run the tests with `npm test`.
