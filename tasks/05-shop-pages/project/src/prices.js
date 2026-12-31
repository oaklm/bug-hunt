const percentOff = { trade: 20, partner: 35 };

// The price of a product in cents for one customer, or for a guest.
export function priceFor(product, { currency, customer }, now) {
  const normal = product.prices[currency];
  const contract = customer?.contract;
  if (!contract || contract.until <= now) return normal;
  return Math.round((normal * (100 - (percentOff[contract.kind] ?? 0))) / 100);
}
