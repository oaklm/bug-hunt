# Card payments

Takes card payments for orders through a payment provider.

- An order can be paid in several parts, for example a deposit and the rest. Two parts can have the same amount.
- A payment can be given back in parts too, and two of those can have the same amount.
- When the provider does not answer, is too busy (429) or has an error of its own (5xx), we ask up to three more times.
- When it still does not work, nobody knows if money moved. The order is then `unclear`, and a person has to look at it before anything else happens with it.
- A card that is refused (402) is not tried again. The customer can pay again later.

## The provider

`send({ method, path, headers, body })` resolves with `{ status, body }` or rejects when no answer came. From their manual:

> Every POST needs an `Idempotency-Key` header with a value of your choice, up to 64 characters. When we have seen the key before, we do nothing and repeat our first answer. A 429 or 5xx is not remembered.

Run the tests with `npm test`.
