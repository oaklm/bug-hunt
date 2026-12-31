// Runs a shell command in a folder, with a time limit and without our secrets.

import { spawn } from 'node:child_process';

// The Dockerfile sets this. The runner is root there, and every workspace gets a
// user of its own from this number on. Its commands can read neither the tasks,
// nor our API key, nor any other workspace.
export const firstUser = Number(process.env.BUGHUNT_FIRST_UID) || undefined;

const running = new Set();

function stop(child) {
  try {
    process.kill(-child.pid, 'SIGKILL'); // The minus means everything it started, too.
  } catch {
    // Already gone.
  }
}

process.on('exit', () => running.forEach(stop));

// Collects text and keeps only the first and the last part of a long one.
export function createCutter(limit) {
  const half = Math.floor(limit / 2);
  let start = '';
  let end = '';
  let total = 0;
  return {
    add(text) {
      total += text.length;
      start += text.slice(0, limit - start.length);
      end = (end + text).slice(-half);
    },
    result() {
      if (total <= limit) return start;
      const missing = total - 2 * half;
      return `${start.slice(0, half)}\n[… ${missing} characters are left out here. Ask for a smaller part to see them. …]\n${end}`;
    },
  };
}

// Resolves with { code, output, timedOut }. `code` is null when it was stopped.
// Of a long output, `keep` characters are left.
export function runCommand(command, { cwd, home, user, seconds, keep = 20_000 }) {
  return new Promise((resolve, reject) => {
    const child = spawn('/bin/sh', ['-c', command], {
      cwd,
      // Nothing else is passed on, above all not the API key.
      env: { PATH: process.env.PATH, HOME: home, TMPDIR: home, LANG: 'C.UTF-8', TZ: 'UTC', PYTHONDONTWRITEBYTECODE: '1' },
      uid: user,
      gid: user,
      detached: true, // A process group of its own, so that we can stop all of it.
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    running.add(child);

    const output = createCutter(keep);
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8');
      stream.on('data', output.add);
    }

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      stop(child);
    }, seconds * 1000);

    child.on('error', reject);
    child.on('exit', () => {
      clearTimeout(timer);
      stop(child); // Whatever it left running in the background.
      setTimeout(() => [child.stdout, child.stderr].forEach((stream) => stream.destroy()), 500).unref();
    });
    child.on('close', (code) => {
      running.delete(child);
      resolve({ code, output: output.result(), timedOut });
    });
  });
}
