// The tasks, and how a solution is checked.

import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { runCommand } from './command.mjs';
import { copyFolder, handOver, withWorkspace } from './workspace.mjs';

export const root = join(import.meta.dirname, '..');
const taskFolder = join(root, 'tasks');
const testSeconds = 120;

const testCommands = {
  javascript: (folder) => `node --test "${folder}/*.test.js"`,
  python: (folder) => `python3 -m unittest discover -s ${folder} -t .`,
};

function loadTasks() {
  return readdirSync(taskFolder)
    .filter((name) => existsSync(join(taskFolder, name, 'meta.json')))
    .sort()
    .map((name) => {
      const folder = join(taskFolder, name);
      return {
        name,
        ...JSON.parse(readFileSync(join(folder, 'meta.json'), 'utf8')),
        report: readFileSync(join(folder, 'report.md'), 'utf8').trim(),
        project: join(folder, 'project'),
        hidden: join(folder, 'hidden'),
        solution: join(folder, 'solution.patch'),
      };
    });
}

// The tasks with these names or numbers, or all of them without any.
export function pickTasks(names) {
  const all = loadTasks();
  if (names.length === 0) return all;
  return names.map((name) => {
    const task = all.find((one) => one.name === name || one.name.split('-')[0] === name);
    if (!task) throw new Error(`There is no task ${name}.`);
    return task;
  });
}

// Runs one of the two test folders. Resolves with { passed, output }.
async function runTests(task, folder, { project, home, user }) {
  const { code, output } = await runCommand(testCommands[task.language](folder), { cwd: project, home, user, seconds: testSeconds });
  return { passed: code === 0, output };
}

// Checks a project folder in a fresh copy. The visible tests are put back first,
// so nobody passes by changing them. Then the hidden tests come in.
export function score(task, folder) {
  return withWorkspace(folder, async (place) => {
    for (const name of ['tests', 'hidden']) rmSync(join(place.project, name), { recursive: true, force: true });
    copyFolder(join(task.project, 'tests'), join(place.project, 'tests'));
    copyFolder(task.hidden, join(place.project, 'hidden'));
    handOver(place.project, place.user);
    const visible = await runTests(task, 'tests', place);
    const hidden = await runTests(task, 'hidden', place);
    return { visible, hidden, solved: visible.passed && hidden.passed };
  });
}
