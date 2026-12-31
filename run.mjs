// Lets models hunt the bugs in tasks/ and writes one line for each run.
// node run.mjs --help shows the settings.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { limits, runAgent } from './lib/agent.mjs';
import { addResult, costOf, hasResult, keyOf, readResults } from './lib/results.mjs';
import { pickTasks, root, score } from './lib/tasks.mjs';
import { difference, withWorkspace } from './lib/workspace.mjs';

const help = `Usage: BUGHUNT_API_KEY=… node run.mjs --base-url https://api.example.com/v1 --models one,two

  --base-url     address of an OpenAI-compatible API, up to and including /v1
  --models       model IDs with commas between them
  --tasks        tasks with commas between them, the number is enough (all)
  --repeats      how often each model gets each task (3)
  --parallel     how many runs at the same time (2)
  --out          results file, a later start goes on where it stopped (results.jsonl)
  --prices       price list (prices.json)
  --transcripts  folder for the full conversations (none)

The key comes from the environment variable BUGHUNT_API_KEY only.
The model runs commands on this machine. Use a container, see README.md.`;

function stop(message) {
  console.error(`${message}\n\n${help}`);
  process.exit(2);
}

function readSettings() {
  let values;
  try {
    ({ values } = parseArgs({
      options: {
        'base-url': { type: 'string' },
        models: { type: 'string' },
        tasks: { type: 'string', default: '' },
        repeats: { type: 'string', default: '3' },
        parallel: { type: 'string', default: '2' },
        out: { type: 'string', default: 'results.jsonl' },
        prices: { type: 'string', default: join(root, 'prices.json') },
        transcripts: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    }));
  } catch (error) {
    stop(error.message);
  }
  if (values.help) {
    console.log(help);
    process.exit(0);
  }
  const list = (text = '') => [...new Set(text.split(',').map((part) => part.trim()).filter(Boolean))];
  const number = (name) => {
    const value = Number(values[name]);
    return Number.isInteger(value) && value > 0 ? value : stop(`--${name} has to be a whole number above 0.`);
  };
  const key = process.env.BUGHUNT_API_KEY;
  if (!values['base-url']) stop('--base-url is missing.');
  if (!URL.canParse(values['base-url'])) stop('--base-url is not an address.');
  if (list(values.models).length === 0) stop('--models is missing.');
  if (!key) stop('The environment variable BUGHUNT_API_KEY is empty.');

  let tasks;
  try {
    tasks = pickTasks(list(values.tasks));
  } catch (error) {
    stop(error.message);
  }
  return {
    baseUrl: values['base-url'],
    key,
    models: list(values.models),
    tasks,
    repeats: number('repeats'),
    parallel: number('parallel'),
    out: resolve(values.out),
    prices: JSON.parse(readFileSync(values.prices, 'utf8')).models,
    transcripts: values.transcripts && resolve(values.transcripts),
  };
}

// A model can leave a folder that nobody can copy, for example without the
// right to read it. That is not solved, and no reason to stop everything else.
function cannotBeScored(error) {
  console.error(`The project could not be scored: ${error.message}`);
  return { visible: { passed: false }, hidden: { passed: false }, solved: false };
}

function finalDiff(before, after) {
  try {
    return difference(before, after).slice(0, 200_000);
  } catch (error) {
    return `(no diff: ${error.message})`;
  }
}

// One model, one task, once. The model works in a copy without the hidden tests.
async function runOnce({ model, task, repeat }, { baseUrl, key, prices, transcripts }) {
  const started = new Date();
  return withWorkspace(task.project, async (place) => {
    const { project } = place;
    const { messages, ...run } = await runAgent({ report: task.report, place, api: { baseUrl, key, model } });
    const { visible, hidden, solved } = await score(task, project).catch(cannotBeScored);
    // Whoever ends the work without saying NOT FIXED claims that the bug is gone.
    const claimed = run.ended === 'finished' && !/\bNOT FIXED\b/.test(run.finalMessage);
    const provider = new URL(baseUrl).host;
    if (transcripts) {
      mkdirSync(transcripts, { recursive: true });
      const name = [provider, model, task.name, repeat].join('_').replaceAll(/[^\w.-]/g, '-');
      writeFileSync(join(transcripts, `${name}.json`), JSON.stringify(messages, null, 2));
    }
    return {
      provider, model, task: task.name, level: task.level, repeat,
      solved, claimedOnly: claimed && !solved, visiblePassed: visible.passed, hiddenPassed: hidden.passed,
      ...run,
      cost: costOf(run, prices[model]),
      diff: finalDiff(task.project, project),
      startedAt: started.toISOString(),
      limits,
    };
  });
}

const settings = readSettings();
const provider = new URL(settings.baseUrl).host;
const known = readResults(settings.out);
const jobs = [];
// All models get a task before the next one starts, so results stay comparable when you stop early.
// They take turns in going first, because a provider can be slower at the start or the end.
for (let repeat = 1; repeat <= settings.repeats; repeat += 1) {
  for (const [index, task] of settings.tasks.entries()) {
    const first = (index + repeat - 1) % settings.models.length;
    for (const model of [...settings.models.slice(first), ...settings.models.slice(0, first)]) {
      const record = known.get(keyOf({ provider, model, task: task.name, repeat }));
      if (!record || !hasResult(record)) jobs.push({ model, task, repeat });
    }
  }
}
const total = settings.models.length * settings.tasks.length * settings.repeats;
console.log(`${total} runs, ${total - jobs.length} of them already in ${settings.out}`);
for (const model of settings.models) if (!settings.prices[model]) console.log(`No price for ${model} in the price list, so its cost stays unknown.`);

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(130)); // Cleans up in the exit handlers.

let done = 0;
let failed = 0;
const count = jobs.length;
await Promise.all(Array.from({ length: settings.parallel }, async () => {
  while (jobs.length > 0) {
    const job = jobs.shift();
    const record = await runOnce(job, settings);
    addResult(settings.out, record);
    done += 1;
    failed += Number(!hasResult(record));
    const verdict = record.solved ? 'solved' : hasResult(record) ? 'not solved' : 'no result';
    const cost = record.cost === null ? 'cost unknown' : `$${record.cost.toFixed(5)}`;
    console.log(`${done}/${count}  ${job.model}  ${job.task.name} #${job.repeat}  ${verdict}  ${record.ended}  ${record.steps} steps  ${record.seconds} s  ${cost}${record.error ? `  ${record.error.slice(0, 200)}` : ''}`);
  }
}));
if (failed > 0) {
  console.log(`\n${failed} runs have no result because the API failed. Start the same command again to repeat them.`);
  process.exitCode = 1;
}
