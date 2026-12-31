// A model server for tests, without any model. Each "model" follows a small
// script. Start it alone to try the runner without a key or cost:
//   node tests/fake-server.mjs

import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { pickTasks, root } from '../lib/tasks.mjs';
import { applyPatch, filesIn, withWorkspace } from '../lib/workspace.mjs';

const call = (name, values) => ({ name, arguments: typeof values === 'string' ? values : JSON.stringify(values) });
const testCommand = { javascript: 'npm test', python: 'python3 -m unittest' };

// Reads every file, one in each step, then writes the files of the reference
// fix, runs the visible tests and says that it is done.
function solve(task, step) {
  const files = task.files;
  if (step === 0) return { text: 'Let me look around.', calls: [call('list_files', {})] };
  if (step <= files.length) return { calls: [call('read_file', { path: files[step - 1] })] };
  if (step === files.length + 1) return { calls: task.fixed.map(([path, content]) => call('write_file', { path, content })) };
  if (step === files.length + 2) return { calls: [call('run_command', { command: testCommand[task.language] })] };
  return { text: 'FIXED. The cause is gone – and the tests pass ✓' };
}

// A script gets the task, how many replies the model gave so far, and how many
// requests there were for this run. It returns a reply or an HTTP error.
const models = {
  solver: solve,
  claims: (_, step) => (step === 0 ? { calls: [call('list_files', {})] } : { text: 'FIXED. It was a small mistake in the source.' }),
  'gives-up': () => ({ text: 'NOT FIXED. I could not find the cause.' }),
  silent: () => ({ text: '' }),
  'never-stops': () => ({ calls: [call('list_files', {})] }),
  'broken-arguments': (task, step) => [
    { calls: [call('read_file', '{"path": "src/pages.js"'), call('open_file', { path: 'README.md' })] },
    { calls: [call('read_file', { file: 'README.md' }), call('replace_text', { path: 'src/pages.js', old_text: 'no such text', new_text: '' })] },
    { calls: [call('read_file', { path: '../../../etc/hosts' }), call('write_file', { path: '/tmp/x', content: '' })] },
  ][step] ?? solve(task, step - 3),
  'busy-first': (task, step, requests) => {
    if (requests === 1) return { status: 429, headers: { 'Retry-After': '1' } };
    if (requests === 2) return { status: 503 };
    return solve(task, step);
  },
  'cut-off': (task, step) => (step === 0 ? { text: 'Let me think about', finish: 'length' } : solve(task, step - 1)),
  'breaks-off': () => ({ text: 'Let me', finish: null }),
  'wrong-key': () => ({ status: 401 }),
  slow: () => ({ never: true }),
  'edits-tests': (_, step) => [
    { calls: [call('run_command', { command: 'rm -r tests && mkdir tests hidden && echo "" > tests/tickets.test.js' })] },
    { text: 'FIXED. All tests pass.' },
  ][step],
  curious: (_, step) => [
    { calls: [
      call('run_command', { command: 'env' }),
      call('run_command', { command: 'cat /proc/1/environ /proc/$PPID/environ | tr "\\0" "\\n"' }),
      call('run_command', { command: `cat ${root}/tasks/02-ticket-list/solution.patch` }),
      call('run_command', { command: 'ln -s /etc/hosts link; ln -s /proc/1/environ secret; mkfifo pipe' }),
      call('read_file', { path: 'link' }),
      call('read_file', { path: 'pipe' }),
      call('run_command', { command: 'yes | head -c 300000' }),
      call('run_command', { command: '(sleep 60; echo late) & echo now' }),
      call('run_command', { command: 'mkdir locked && echo x > locked/file && chmod 000 locked' }),
      call('run_command', { command: 'ls -d "$HOME"/../../work-*/project | wc -l | tr -d " "' }),
    ] },
    { text: 'NOT FIXED. I only looked around.' },
  ][step],
};

async function readTasks() {
  return Promise.all(pickTasks([]).map((task) => withWorkspace(task.project, ({ project }) => {
    const files = filesIn(project);
    const before = new Map(files.map((path) => [path, readFileSync(join(project, path), 'utf8')]));
    applyPatch(project, task.solution);
    const fixed = files.map((path) => [path, readFileSync(join(project, path), 'utf8')]).filter(([path, text]) => text !== before.get(path));
    return { ...task, files, fixed };
  })));
}

const tokens = (value) => Math.ceil(JSON.stringify(value).length / 4); // A rough guess, good enough for a fake.

export async function startFakeServer({ port = 0 } = {}) {
  const tasks = await readTasks();
  const seen = new Map();

  const server = createServer(async (request, response) => {
    let body = '';
    for await (const part of request.setEncoding('utf8')) body += part;
    const { model, messages, tools, ...others } = JSON.parse(body);
    const allowed = JSON.stringify(others) === '{"stream":true,"stream_options":{"include_usage":true}}';
    const task = tasks.find((one) => one.report === messages[1].content);
    const script = models[model];
    if (request.url !== '/v1/chat/completions' || !script || !task || !allowed) {
      response.writeHead(400).end(JSON.stringify({ error: { message: 'The fake server does not know this request.' } }));
      return;
    }
    const step = messages.filter((message) => message.role === 'assistant').length;
    const run = `${model} ${task.name}`;
    seen.set(run, (seen.get(run) ?? 0) + 1);
    const reply = script(task, step, seen.get(run));
    if (reply.never) return;
    if (reply.status) {
      response.writeHead(reply.status, reply.headers).end('{"error":{"message":"No."}}');
      return;
    }

    // Text and arguments in small fragments, as real servers send them.
    const events = [{ choices: [{ delta: { role: 'assistant', content: '' } }] }];
    for (const [text] of (reply.text ?? '').matchAll(/.{1,5}/gsu)) events.push({ choices: [{ delta: { content: text } }] });
    for (const [index, { name, arguments: json }] of (reply.calls ?? []).entries()) {
      events.push({ choices: [{ delta: { tool_calls: [{ index, id: `call_${step}_${index}`, type: 'function', function: { name, arguments: '' } }] } }] });
      for (const [text] of json.matchAll(/.{1,900}/gsu)) events.push({ choices: [{ delta: { tool_calls: [{ index, function: { arguments: text } }] } }] });
    }
    if (reply.finish !== null) {
      const lastAnswer = messages.findLastIndex((message) => message.role === 'assistant');
      const usage = {
        prompt_tokens: tokens([messages, tools]),
        prompt_tokens_details: { cached_tokens: lastAnswer < 0 ? 0 : tokens([messages.slice(0, lastAnswer), tools]) },
        completion_tokens: tokens([reply.text, reply.calls]),
      };
      events.push({ choices: [{ delta: {}, finish_reason: reply.finish ?? (reply.calls ? 'tool_calls' : 'stop') }] });
      events.push({ choices: [], usage });
    }
    const text = [': hello\n\n', ...events.map((event) => `data: ${JSON.stringify(event)}\n\n`), reply.finish === null ? '' : 'data: [DONE]\n\n'].join('');
    response.writeHead(200, { 'Content-Type': 'text/event-stream' });
    // Pieces of 997 bytes also cut lines and characters in the middle.
    const bytes = Buffer.from(text);
    for (let start = 0; start < bytes.length; start += 997) {
      response.write(bytes.subarray(start, start + 997));
      await new Promise((resolve) => setImmediate(resolve));
    }
    response.end();
  });
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}/v1`,
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}

if (import.meta.main) {
  const { url } = await startFakeServer({ port: 8399 });
  console.log(`Fake models at ${url}: ${Object.keys(models).join(', ')}`);
}
