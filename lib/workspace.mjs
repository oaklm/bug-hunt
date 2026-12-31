// Temporary folders, copies and differences.

import { execFileSync, spawnSync } from 'node:child_process';
import { chownSync, cpSync, lchownSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { firstUser } from './command.mjs';

const ignored = new Set(['node_modules', '.git', '__pycache__', '.DS_Store']);

function remove(folder) {
  try {
    // A model may have taken away the right to look into a folder.
    spawnSync('chmod', ['-R', 'u+rwX', folder], { stdio: 'ignore' });
    rmSync(folder, { recursive: true, force: true });
  } catch (error) {
    console.error(`Could not remove ${folder}: ${error.code}`);
  }
}

const open = new Set();
process.on('exit', () => open.forEach(remove));

// Copies a folder. Leaves out caches and everything that is no file, folder or link.
export function copyFolder(from, to, { links = true } = {}) {
  cpSync(from, to, {
    recursive: true,
    verbatimSymlinks: true,
    filter(path) {
      const stat = lstatSync(path);
      return !ignored.has(basename(path)) && (stat.isFile() || stat.isDirectory() || (links && stat.isSymbolicLink()));
    },
  });
}

// Hands a folder to the user who runs the commands. Does nothing outside the container.
export function handOver(folder, user) {
  if (!user) return;
  chownSync(folder, user, user);
  for (const name of readdirSync(folder, { recursive: true })) lchownSync(join(folder, name), user, user);
}

// Every file below a folder, as sorted relative paths.
export function filesIn(folder) {
  const found = [];
  const walk = (path) => {
    for (const entry of readdirSync(join(folder, path), { withFileTypes: true })) {
      if (ignored.has(entry.name)) continue;
      if (entry.isDirectory()) walk(join(path, entry.name));
      else found.push(join(path, entry.name));
    }
  };
  walk('');
  return found.sort();
}

let workspaces = 0;

// Calls `work` with a new folder that has `project` (a copy of `source`) and an
// empty `home` in it, and removes everything afterwards. In the container the
// folder belongs to `user`, and nobody else can look into it.
export async function withWorkspace(source, work) {
  const top = realpathSync(mkdtempSync(join(tmpdir(), 'work-')));
  open.add(top);
  const user = firstUser && firstUser + (workspaces % 50_000);
  workspaces += 1;
  try {
    const project = join(top, 'project');
    const home = join(top, 'home');
    copyFolder(source, project);
    mkdirSync(home);
    handOver(top, user);
    return await work({ project, home, user });
  } finally {
    remove(top);
    open.delete(top);
  }
}

// What has to change in `before` to get `after`, as a patch for `patch -p1`.
// Leaves out symbolic links, because diff would follow them out of the project.
export function difference(before, after) {
  const top = mkdtempSync(join(tmpdir(), 'diff-'));
  try {
    copyFolder(before, join(top, 'a'), { links: false });
    copyFolder(after, join(top, 'b'), { links: false });
    // `diff` ends with 1 when it found something. That is not an error.
    const { stdout, status, stderr } = spawnSync('diff', ['-ruN', 'a', 'b'], { cwd: top, encoding: 'utf8', maxBuffer: 1e9 });
    if (status !== 0 && status !== 1) throw new Error(`diff failed: ${stderr}`);
    return stdout
      .replaceAll(/^diff -ruN .*\n/gm, '')
      .replaceAll(/^((?:---|\+\+\+) [ab]\/[^\t\n]*)\t.*$/gm, '$1'); // No time stamps.
  } finally {
    remove(top);
  }
}

export function applyPatch(folder, patch) {
  execFileSync('patch', ['-p1', '-s', '-i', patch], { cwd: folder, stdio: 'pipe' });
}
