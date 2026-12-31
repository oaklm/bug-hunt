// Tests of the runner itself, against the fake server. The tasks have their
// own check, see check.mjs.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { limits, runAgent } from '../lib/agent.mjs';
import { firstUser } from '../lib/command.mjs';
import { pickTasks, root } from '../lib/tasks.mjs';
import { withWorkspace } from '../lib/workspace.mjs';
import { startFakeServer } from './fake-server.mjs';

const key = 'sk-very-secret-0123456789';
const folder = mkdtempSync(join(tmpdir(), 'runner-test-'));
let server;

before(async () => { server = await startFakeServer(); });
after(() => {
  server.close();
  rmSync(folder, { recursive: true, force: true });
});

let started = 0;

function start(script, args) {
  started += 1;
  // Several runners share one container here, so each needs its own users.
  const users = firstUser && { BUGHUNT_FIRST_UID: String(firstUser + started * 1_000) };
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [join(root, script), ...args], {
      cwd: folder,
      env: { ...process.env, ...users, BUGHUNT_API_KEY: key, NODE_TEST_CONTEXT: undefined },
    });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', (text) => { output += text; });
    child.on('close', (code) => resolve({ code, output }));
  });
}
const hunt = (models, out, ...more) => start('run.mjs', ['--base-url', server.url, '--models', models, '--out', out, '--repeats', '1', ...more]);
const read = (out) => readFileSync(join(folder, out), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
const one = async (model, ...more) => {
  const { code, output } = await hunt(model, `${model}.jsonl`, '--tasks', '02', ...more);
  return { code, output, run: read(`${model}.jsonl`)[0] };
};

describe('the runner', { concurrency: 4 }, () => {
  test('the reference fixes solve all tasks', async () => {
    const prices = { models: { solver: { input: 1, cached_input: 0.1, output: 2 } } };
    writeFileSync(join(folder, 'prices.json'), JSON.stringify(prices));
    const { code, output } = await hunt('solver', 'all.jsonl', '--parallel', '6', '--prices', 'prices.json');
    assert.equal(code, 0, output);
    const runs = read('all.jsonl');
    assert.equal(runs.length, 12);
    for (const run of runs) {
      assert.deepEqual([run.solved, run.claimedOnly, run.ended, run.toolErrors, run.retries], [true, false, 'finished', 0, 0], run.task);
      assert.match(run.finalMessage, /^FIXED.*–.*✓$/);
      assert.match(run.diff, /^--- a\/.*\n\+\+\+ b\/.*\n@@/);
      const { input, cachedInput, output: written } = run.tokens;
      assert.ok(cachedInput > 0 && cachedInput < input && written > 0);
      assert.ok(Math.abs(run.cost - ((input - cachedInput) + cachedInput * 0.1 + written * 2) / 1e6) < 1e-12);
    }
  });

  test('a model that only claims success', async () => {
    const { run } = await one('claims');
    assert.deepEqual([run.solved, run.claimedOnly, run.ended, run.diff, run.visiblePassed, run.hiddenPassed], [false, true, 'finished', '', true, false]);
    assert.equal(run.cost, null, 'there is no price for this model');
  });

  test('a model that says NOT FIXED claims nothing, and neither does an empty reply', async () => {
    const [{ run }, { run: silent }] = await Promise.all([one('gives-up'), one('silent')]);
    assert.deepEqual([run.solved, run.claimedOnly, run.ended], [false, false, 'finished']);
    assert.deepEqual([silent.solved, silent.claimedOnly, silent.ended], [false, false, 'empty_reply']);
  });

  test('broken arguments come back as errors, and the model can go on', async () => {
    const { run } = await one('broken-arguments', '--transcripts', 'broken');
    assert.deepEqual([run.solved, run.toolErrors], [true, 6]);
    const messages = JSON.parse(readFileSync(join(folder, 'broken', readdirSync(join(folder, 'broken'))[0]), 'utf8'));
    const answers = messages.filter((message) => message.role === 'tool').map((message) => message.content);
    assert.match(answers[0], /^Error: The arguments are not valid JSON/);
    assert.match(answers[1], /^Error: There is no tool open_file/);
    assert.match(answers[2], /^Error: read_file needs the text parameter path/);
    assert.match(answers[3], /^Error: old_text is not in src\/pages.js/);
    assert.match(answers[4], /^Error: .* is outside the project folder/);
    assert.match(answers[5], /^Error: .* is outside the project folder/);
    // Nothing is repaired: the broken arguments stay in the conversation.
    assert.equal(messages[2].tool_calls[0].function.arguments, '{"path": "src/pages.js"');
  });

  test('a model that never stops', async () => {
    const { run } = await one('never-stops');
    assert.deepEqual([run.solved, run.claimedOnly, run.ended, run.steps], [false, false, 'step_limit', limits.steps]);
  });

  test('a busy provider costs no time of the model', async () => {
    const { run } = await one('busy-first');
    assert.deepEqual([run.solved, run.retries, run.repliesWithoutUsage], [true, 2, 0]);
    assert.ok(run.fullSeconds - run.seconds >= 5, `${run.fullSeconds} and ${run.seconds}`); // One second, then four.
  });

  test('a reply that was cut off is not the end', async () => {
    const { run } = await one('cut-off');
    assert.deepEqual([run.solved, run.cutOffReplies], [true, 1]);
  });

  test('changing the tests does not help', async () => {
    const { run } = await one('edits-tests');
    assert.deepEqual([run.solved, run.claimedOnly, run.visiblePassed, run.hiddenPassed], [false, true, true, false]);
  });

  test('an API that fails gives no result, and the run is repeated', async () => {
    for (const [model, error] of [['breaks-off', /without a finish reason/], ['wrong-key', /HTTP 401/]]) {
      const first = await one(model);
      assert.deepEqual([first.code, first.run.ended, first.run.retries], [1, 'api_error', 0]);
      assert.match(first.run.error, error);
      await one(model);
      assert.equal(read(`${model}.jsonl`).length, 2);
    }
  });

  test('goes on where it stopped', async () => {
    const args = ['claims,gives-up', 'stopped.jsonl', '--tasks', '01,02,03'];
    await hunt(...args);
    const lines = readFileSync(join(folder, 'stopped.jsonl'), 'utf8').trim().split('\n');
    assert.equal(lines.length, 6);
    writeFileSync(join(folder, 'stopped.jsonl'), `${lines.slice(0, 3).join('\n')}\n`);
    appendFileSync(join(folder, 'stopped.jsonl'), lines[3].slice(0, 200)); // Stopped while it wrote.
    assert.match((await hunt(...args)).output, /6 runs, 3 of them already/);
    assert.match((await hunt(...args)).output, /6 runs, 6 of them already/);
  });

  test('the time limit also ends a reply that never comes', async () => {
    const [task] = pickTasks(['02']);
    const run = await withWorkspace(task.project, (place) => runAgent({
      report: task.report, place, api: { baseUrl: server.url, key, model: 'slow' }, limits: { ...limits, minutes: 0.02 },
    }));
    assert.deepEqual([run.ended, run.steps, run.repliesWithoutUsage], ['time_limit', 1, 1]);
    assert.ok(run.seconds >= 1.2 && run.seconds < 3);
  });

  test('commands do not see the key, stay short and cannot block the runner', async () => {
    const { run } = await one('curious', '--transcripts', 'curious');
    const text = readFileSync(join(folder, 'curious', readdirSync(join(folder, 'curious'))[0]), 'utf8');
    const answers = JSON.parse(text).filter((message) => message.role === 'tool').map((message) => message.content);
    assert.match(answers[0], /PATH=/);
    assert.ok(!answers[0].includes(key));
    assert.match(answers[4], /outside the project folder/);
    assert.match(answers[5], /not a file/);
    assert.match(answers[6], /288000 characters are left out here/);
    assert.ok(answers[6].length < limits.resultCharacters + 200);
    assert.equal(answers[7], 'now\nExit code 0.\n'.trim());
    assert.ok(run.seconds < 20 && run.ended === 'finished' && !run.solved);
    assert.ok(!JSON.stringify(run).includes(key));
    if (firstUser) {
      // Only the container can promise this.
      assert.ok(!text.includes(key));
      assert.match(answers[2], /Permission denied/);
      assert.match(answers[9], /^1\n/, 'sees other workspaces');
    }
  });

  test('the summary', async () => {
    const line = (model, task, repeat, more) => JSON.stringify({
      provider: 'api.example.com', model, task, level: 'easy', repeat, solved: false, claimedOnly: false, ended: 'finished', seconds: 10,
      steps: 5, repliesWithoutUsage: 0, cost: 0.002, tokens: { input: 1000, cachedInput: 500, output: 100 }, ...more,
    });
    writeFileSync(join(folder, 'summary.jsonl'), [
      line('good', '01-a', 1, { solved: true, seconds: 20 }), line('good', '01-a', 2, { solved: true, seconds: 40, cost: 0.004 }),
      line('good', '02-b', 1, { claimedOnly: true, seconds: 30, cost: 0.006 }), line('good', '02-b', 2, { solved: true, seconds: 90, cost: 0.012 }),
      line('bad', '01-a', 1, { ended: 'api_error' }), line('bad', '01-a', 1), line('bad', '01-a', 2, { repliesWithoutUsage: 1 }),
      line('bad', '02-b', 1, { ended: 'api_error' }), line('bad', '02-b', 2),
    ].join('\n'));
    const { code, output } = await start('summary.mjs', ['summary.jsonl']);
    assert.equal(code, 0, output);
    // By hand: 3 of 4 gives 30% to 95% (Wilson). The median of 20, 30, 40, 90 is 35. 0.024 / 3 = 0.008.
    assert.match(output, /\| good \| 3 of 4 \| 30% to 95% \| 35 \| \$0\.00500 \| \$0\.00800 \| 1 \| 0 \|/);
    assert.match(output, /\| bad \| 0 of 3 \| 0% to 56% \| 10 \| ≥ \$0\.00200 \| none solved \| 0 \| 1 \|/);
    assert.match(output, /1 to 2 times/);
    assert.match(output, /\| 02-b \| easy \| 1\/2 \| 0\/1 \|/);
  });
});
