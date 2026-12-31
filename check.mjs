// Proves that every task is sound: node check.mjs [task ...]
//
//   original project      visible tests pass, hidden tests fail
//   after solution.patch  visible and hidden tests pass
//   variants/<task>/      other right fixes pass, tempting wrong ones fail
//
// Every hidden suite runs five times before and five times after the fix. One
// different result among them fails the check.

import { existsSync, readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { pickTasks, root, score } from './lib/tasks.mjs';
import { applyPatch, withWorkspace } from './lib/workspace.mjs';

const times = 5;

// How many tests of a hidden suite passed. A suite that cannot even start
// fails as well, but that would prove nothing.
function passedTests(output) {
  const node = /^\S+ pass (\d+)$/m.exec(output);
  if (node) return Number(node[1]);
  const total = Number(/^Ran (\d+) test/m.exec(output)?.[1] ?? 0);
  const bad = [...output.matchAll(/(?:failures|errors)=(\d+)/g)].reduce((sum, match) => sum + Number(match[1]), 0);
  return total - bad;
}

// Applies a patch to a fresh copy, runs all tests and returns what is not as expected.
async function problemsWith({ task, name, patch, visible, hidden }) {
  const result = await withWorkspace(task.project, ({ project }) => {
    if (patch) applyPatch(project, patch);
    return score(task, project);
  });
  const problems = [];
  if (visible !== undefined && result.visible.passed !== visible) problems.push(`the visible tests should ${visible ? 'pass' : 'fail'}\n${result.visible.output}`);
  if (result.hidden.passed !== hidden) problems.push(`the hidden tests should ${hidden ? 'pass' : 'fail'}\n${result.hidden.output}`);
  if (passedTests(result.hidden.output) < 1) problems.push(`not one hidden test passes\n${result.hidden.output}`);
  return problems.map((problem) => `${name}: ${problem}`);
}

function jobsFor(task) {
  const folder = join(root, 'variants', task.name);
  const variants = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.patch')).sort() : [];
  const repeat = (job) => Array.from({ length: times }, (_, run) => ({ ...job, name: `${job.name}, run ${run + 1}` }));
  return [
    ...repeat({ task, name: 'original', visible: true, hidden: false }),
    ...repeat({ task, name: 'solution.patch', patch: task.solution, visible: true, hidden: true }),
    ...variants.map((name) => name.startsWith('right-')
      ? { task, name, patch: join(folder, name), visible: true, hidden: true }
      : { task, name, patch: join(folder, name), hidden: false }),
  ];
}

const tasks = pickTasks(process.argv.slice(2));
const waiting = tasks.flatMap(jobsFor);
const open = new Map(tasks.map((task) => [task, { left: jobsFor(task).length, problems: [] }]));
let good = 0;

async function work() {
  while (waiting.length > 0) {
    const job = waiting.shift();
    const state = open.get(job.task);
    state.problems.push(...await problemsWith(job));
    state.left -= 1;
    if (state.left > 0) continue;
    const names = jobsFor(job.task).map(({ name }) => name);
    const count = (start) => names.filter((name) => name.startsWith(start)).length;
    console.log(`${state.problems.length ? 'FAIL' : 'ok  '}  ${job.task.name.padEnd(20)} ${job.task.level.padEnd(7)} ${job.task.language.padEnd(11)} other fixes accepted: ${count('right-')}, wrong fixes caught: ${count('wrong-')}`);
    for (const problem of state.problems) console.log(problem.replaceAll(/^/gm, '      '));
    if (state.problems.length === 0) good += 1;
  }
}

await Promise.all(Array.from({ length: Math.max(4, Math.floor(availableParallelism() / 2)) }, work));
console.log(`\n${good} of ${tasks.length} tasks are sound. Each hidden suite ran ${times} times before and ${times} times after the fix.`);
process.exitCode = tasks.length > 0 && good === tasks.length ? 0 : 1;
