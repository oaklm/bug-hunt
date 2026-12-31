import { Unclear } from './errors.js';

const waits = [500, 2_000, 5_000];

const isTemporary = (answer) => answer.status === 429 || answer.status >= 500;

// Runs `attempt` until it brings a clear answer, four times at most.
export async function withRetry(attempt, sleep) {
  for (let tries = 0; ; tries += 1) {
    let answer;
    try {
      answer = await attempt();
    } catch {
      answer = null;
    }
    if (answer && !isTemporary(answer)) return answer;
    if (tries === waits.length) throw new Unclear('The payment provider gave no clear answer.');
    await sleep(waits[tries]);
  }
}
