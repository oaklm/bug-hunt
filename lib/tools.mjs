// The five tools of the agent. Nothing is repaired here: a wrong name, broken
// arguments or a text that does not match come back to the model as an error.

import { lstatSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { createCutter, runCommand } from './command.mjs';
import { filesIn, handOver } from './workspace.mjs';

class ToolError extends Error {}

const largestFile = 5_000_000; // Bytes.

function cut(text, limit) {
  const cutter = createCutter(limit);
  cutter.add(text);
  return cutter.result();
}

// The full path of a file in the project. Refuses everything outside of it,
// also when a symbolic link leads there.
function locate(project, path) {
  const full = resolve(project, path);
  let existing = full;
  while (!lstatSync(existing, { throwIfNoEntry: false })) existing = dirname(existing);
  let real;
  try {
    real = realpathSync(existing);
  } catch {
    throw new ToolError(`${path} is a broken link.`);
  }
  if (real !== project && !real.startsWith(project + sep)) throw new ToolError(`${path} is outside the project folder.`);
  return full;
}

function readText(project, path) {
  const full = locate(project, path);
  const stat = statSync(full, { throwIfNoEntry: false });
  if (!stat) throw new ToolError(`There is no file ${path}.`);
  if (!stat.isFile()) throw new ToolError(`${path} is not a file.`);
  if (stat.size > largestFile) throw new ToolError(`${path} is too large to read as a whole.`);
  return readFileSync(full, 'utf8');
}

function writeText({ project, user }, path, text) {
  const full = locate(project, path);
  const stat = statSync(full, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) throw new ToolError(`${path} is not a file.`);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, text);
  handOver(project, user);
}

const text = (description) => ({ type: 'string', description });

const tools = {
  list_files: {
    description: 'List every file in the project folder.',
    parameters: {},
    run: (_, { project, keep }) => cut(filesIn(project).join('\n'), keep),
  },
  read_file: {
    description: 'Read a text file.',
    parameters: { path: text('Path in the project folder, such as src/index.js') },
    run: ({ path }, { project, keep }) => cut(readText(project, path), keep) || '(The file is empty.)',
  },
  replace_text: {
    description: 'Replace a piece of text in a file. The old text has to be in the file exactly once, with the same spaces and line breaks.',
    parameters: { path: text('Path in the project folder'), old_text: text('The text to replace'), new_text: text('The text to put there') },
    run({ path, old_text: old, new_text: fresh }, place) {
      if (!old) throw new ToolError('old_text is empty.');
      const parts = readText(place.project, path).split(old);
      if (parts.length === 1) throw new ToolError(`old_text is not in ${path}.`);
      if (parts.length > 2) throw new ToolError(`old_text is in ${path} ${parts.length - 1} times. Take a longer piece that is there only once.`);
      writeText(place, path, parts.join(fresh));
      return `Changed ${path}.`;
    },
  },
  write_file: {
    description: 'Write a whole file. Creates it, or replaces everything in it.',
    parameters: { path: text('Path in the project folder'), content: text('The full content of the file') },
    run({ path, content }, place) {
      writeText(place, path, content);
      return `Wrote ${path}.`;
    },
  },
  run_command: {
    description: 'Run a shell command in the project folder, for example the tests. Returns what it prints and its exit code.',
    parameters: { command: text('The command') },
    async run({ command }, { project, home, user, seconds, keep }) {
      const { code, output, timedOut } = await runCommand(command, { cwd: project, home, user, seconds, keep });
      const end = timedOut ? `Stopped after ${Math.round(seconds)} seconds.` : `Exit code ${code}.`;
      return `${output}${output && !output.endsWith('\n') ? '\n' : ''}${end}`;
    },
  },
};

// The same tools in the form that the API wants.
export const toolList = Object.entries(tools).map(([name, { description, parameters }]) => ({
  type: 'function',
  function: {
    name,
    description,
    parameters: { type: 'object', properties: parameters, required: Object.keys(parameters), additionalProperties: false },
  },
}));

// Resolves with { result, failed }. `place` says where the project is, how many
// seconds a command may take and how many characters of a result to keep.
export async function runTool({ name, arguments: json }, place) {
  try {
    if (!Object.hasOwn(tools, name)) throw new ToolError(`There is no tool ${name}. The tools are ${Object.keys(tools).join(', ')}.`);
    const { parameters, run } = tools[name];
    let values;
    try {
      values = JSON.parse(json || '{}');
    } catch (error) {
      throw new ToolError(`The arguments are not valid JSON: ${error.message}`);
    }
    for (const parameter of Object.keys(parameters)) {
      if (typeof values?.[parameter] !== 'string') throw new ToolError(`${name} needs the text parameter ${parameter}.`);
    }
    return { result: await run(values, place), failed: false };
  } catch (error) {
    // An error with a code comes from the system, such as EACCES for a file that cannot be read.
    if (!(error instanceof ToolError) && !error.code) throw error;
    return { result: `Error: ${error instanceof ToolError ? error.message : error.code}`, failed: true };
  }
}
