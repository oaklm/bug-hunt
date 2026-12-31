// The results file: one JSON object in each line, one line for each run.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const keyOf = ({ provider, model, task, repeat }) => JSON.stringify([provider, model, task, repeat]);

// When the API failed, we learned nothing about the model. Such a run is tried
// again the next time, and it counts neither for nor against the model.
export const hasResult = (record) => record.ended !== 'api_error';

// The last line of each run. A line that was cut off when the runner was
// stopped is no line, so that run starts again.
export function readResults(file) {
  const records = new Map();
  if (!existsSync(file)) return records;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    try {
      const record = JSON.parse(line);
      records.set(keyOf(record), record);
    } catch {
      // An empty line or half of one.
    }
  }
  return records;
}

export function addResult(file, record) {
  mkdirSync(dirname(file), { recursive: true });
  const isWhole = !existsSync(file) || /(^|\n)$/.test(readFileSync(file, 'utf8').slice(-1));
  appendFileSync(file, `${isWhole ? '' : '\n'}${JSON.stringify(record)}\n`);
}

// US dollars for one run, or null when the price or the token count is unknown.
export function costOf({ tokens, steps, repliesWithoutUsage }, price) {
  if (!price || repliesWithoutUsage >= steps) return null;
  const { input, cachedInput, output } = tokens;
  return ((input - cachedInput) * price.input + cachedInput * (price.cached_input ?? price.input) + output * price.output) / 1e6;
}
