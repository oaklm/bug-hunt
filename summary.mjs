// Turns results into Markdown tables: node summary.mjs [results.jsonl ...]
// With --prices prices.json the cost is worked out again from the token counts.

import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { costOf, hasResult, readResults } from './lib/results.mjs';

const { values, positionals } = parseArgs({ options: { prices: { type: 'string' } }, allowPositionals: true });
const prices = values.prices && JSON.parse(readFileSync(values.prices, 'utf8')).models;
const records = new Map((positionals.length ? positionals : ['results.jsonl']).flatMap((file) => [...readResults(file)]));
const all = [...records.values()].map((run) => (prices ? { ...run, cost: costOf(run, prices[run.model]) } : run));
if (all.length === 0) {
  console.error('There are no results yet.');
  process.exit(1);
}

function median(numbers) {
  const sorted = [...numbers].sort((one, other) => one - other);
  const middle = sorted.length / 2;
  return sorted.length % 2 ? sorted[Math.floor(middle)] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// The 95% interval of a share (Wilson). It stays sensible for few runs and for 0 or all solved.
function interval(solved, total) {
  const z = 1.96;
  const share = solved / total;
  const middle = share + z ** 2 / (2 * total);
  const spread = z * Math.sqrt((share * (1 - share)) / total + z ** 2 / (4 * total ** 2));
  return [middle - spread, middle + spread].map((value) => Math.min(1, Math.max(0, value / (1 + z ** 2 / total))));
}

const percent = (share) => `${Math.round(share * 100)}%`;
const dollars = (amount) => (amount === 0 ? '$0' : `$${amount.toFixed(Math.max(2, 2 - Math.floor(Math.log10(amount))))}`);
const table = (rows) => rows.map((row, index) => `| ${row.join(' | ')} |${index === 0 ? `\n|${' --- |'.repeat(row.length)}` : ''}`).join('\n');

// The same model from two providers stays apart.
const oneProvider = new Set(all.map((run) => run.provider)).size === 1;
const nameOf = (run) => (oneProvider ? run.model : `${run.model} (${run.provider})`);
const groups = Object.entries(Object.groupBy(all, nameOf)).map(([name, runs]) => {
  const counted = runs.filter(hasResult);
  const solved = counted.filter((run) => run.solved).length;
  return { name, runs, counted, solved, share: counted.length ? solved / counted.length : -1 };
}).sort((one, other) => other.share - one.share || one.name.localeCompare(other.name));

function row({ name, runs, counted, solved }) {
  const without = runs.length - counted.length;
  if (counted.length === 0) return [name, 'no result', '', '', '', '', '', without];
  const costs = counted.map((run) => run.cost);
  const known = !costs.includes(null);
  // Some tokens were never reported, for example of a reply that the time limit cut off.
  const more = counted.some((run) => run.repliesWithoutUsage > 0) ? '≥ ' : '';
  const sum = costs.reduce((one, other) => one + other, 0);
  return [
    name,
    `${solved} of ${counted.length}`,
    interval(solved, counted.length).map(percent).join(' to '),
    Math.round(median(counted.map((run) => run.seconds))),
    known ? more + dollars(median(costs)) : 'unknown',
    known ? (solved ? more + dollars(sum / solved) : 'none solved') : 'unknown',
    counted.filter((run) => run.claimedOnly).length,
    without,
  ];
}

const tasks = [...new Map(all.map((run) => [run.task, run.level]))].sort();
const cell = ({ counted }, task) => {
  const runs = counted.filter((run) => run.task === task);
  return runs.length ? `${runs.filter((run) => run.solved).length}/${runs.length}` : '–';
};
const repeats = tasks.flatMap(([task]) => groups.map(({ counted }) => counted.filter((run) => run.task === task).length));
const [fewest, most] = [Math.min(...repeats), Math.max(...repeats)];

console.log(`## Models

${table([
  ['Model', 'Solved', '95% interval', 'Median seconds', 'Median cost', 'Cost per solved bug', 'Said fixed, but was not', 'No result'],
  ...groups.map(row),
])}

Each model had each task ${fewest === most ? (most === 1 ? 'once' : `${most} times`) : `${fewest} to ${most} times`}, ${tasks.length} task${tasks.length === 1 ? '' : 's'} in all. When the intervals of two models overlap, this test does not tell which one is better. The true uncertainty is larger than the interval, because it treats repeats of one task like different tasks.

Seconds leave out the waiting for a busy provider. The cost per solved bug includes the runs that solved nothing. A "≥" means that the provider did not report the tokens of every reply. "No result" counts runs that ended because the API failed. They are in no other column.

## Tasks

${table([
  ['Task', 'Level', ...groups.map(({ name }) => name)],
  ...tasks.map(([task, level]) => [task, level, ...groups.map((group) => cell(group, task))]),
])}

Solved runs of all runs with a result.`);
