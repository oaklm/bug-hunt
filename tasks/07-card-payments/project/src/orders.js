import { Unclear } from './errors.js';

// Amounts are in cents.
export function createOrders(provider) {
  const orders = new Map();

  function openOrder(id) {
    const order = orders.get(id);
    if (!order) throw new Error('This order does not exist.');
    if (order.unclear) throw new Error('Somebody has to look at this order first.');
    return order;
  }

  // Marks the order when we cannot tell what happened to the money.
  async function guarded(order, work) {
    try {
      return await work();
    } catch (error) {
      if (error instanceof Unclear) order.unclear = true;
      throw error;
    }
  }

  return {
    add(id, total) {
      orders.set(id, { id, total, payments: [], unclear: false });
    },
    async pay(id, card, amount) {
      const order = openOrder(id);
      const payment = await guarded(order, () => provider.pay({ order: id, card, amount }));
      order.payments.push({ id: payment.id, amount, givenBack: 0 });
      return payment.id;
    },
    async giveBack(id, paymentId, amount) {
      const order = openOrder(id);
      const payment = order.payments.find((one) => one.id === paymentId);
      if (!payment || payment.givenBack + amount > payment.amount) throw new Error('There is not that much to give back.');
      await guarded(order, () => provider.giveBack({ payment: paymentId, amount }));
      payment.givenBack += amount;
    },
    show(id) {
      const order = orders.get(id);
      const paid = order.payments.reduce((sum, one) => sum + one.amount - one.givenBack, 0);
      return { paid, open: order.total - paid, payments: order.payments.length, unclear: order.unclear };
    },
  };
}
