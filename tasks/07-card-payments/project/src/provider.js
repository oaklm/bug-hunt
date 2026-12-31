import { Refused } from './errors.js';
import { post } from './request.js';
import { withRetry } from './retry.js';

const pause = (time) => new Promise((resolve) => setTimeout(resolve, time));

export function createProvider({ send, sleep = pause }) {
  async function call(path, body) {
    const answer = await withRetry(() => send(post(path, body)), sleep);
    if (answer.status === 402) throw new Refused('The card was refused.');
    if (answer.status >= 400) throw new Error(`The payment provider answered ${answer.status}.`);
    return answer.body;
  }

  return {
    pay: ({ order, card, amount }) => call('/payments', { reference: order, card, amount }),
    giveBack: ({ payment, amount }) => call(`/payments/${payment}/refunds`, { amount }),
  };
}
