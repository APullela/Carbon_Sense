import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { changed, type Change } from './copies.ts';
export const git = (cwd: string, args: string[], o: { input?: string; env?: NodeJS.ProcessEnv } = {}) =>
  new Promise<string>((ok, no) => {
    const c = execFile(
      'git',
      // A project can bring its own settings that start programs. These two are switched off, so looking at a folder runs nothing from it.
      // A name like app/[id]/page.js is a name, not a pattern.
      ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', ...args],
      { cwd, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_LITERAL_PATHSPECS: '1', ...o.env }, maxBuffer: 64e6 },
      (e, out, err) => (e ? no(new Error(err.trim() || e.message)) : ok(out)),
    );
    if (o.input !== undefined) c.stdin!.end(o.input);
  });
export async function about(folder: string) {
  try {
    const top = (await git(folder, ['rev-parse', '--show-toplevel'])).trim(),
      now = (await git(folder, ['rev-parse', '--abbrev-ref', 'HEAD'])).trim();
    return { git: true, top, branch: now };
  } catch {
    return { git: false, top: '', branch: '' };
  }
}
/**
 * Saves the fix as one commit on a new branch. It never switches branches, never touches your files, and never moves a branch you have:
 * the commit is built on the side with its own index, and only then gets a new name.
 */
export async function putOnBranch(folder: string, changes: Change[], message: string) {
  const at = await about(folder);
  if (!at.git)
    throw new Error('This folder isn’t a git project, so there is no branch to make. Download the patch instead.');
  const head = (
      await git(folder, ['rev-parse', '--verify', 'HEAD']).catch(() => {
        throw new Error('This project has no commits yet. Make one first.');
      })
    ).trim(),
    prefix = (await git(folder, ['rev-parse', '--show-prefix'])).trim();
  for (const c of changes) {
    const d = await git(folder, ['status', '--porcelain', '--', c.file]);
    if (d.trim()) throw new Error(`${c.file} has changes you haven’t committed. Commit them first, then scan again.`);
  }
  const files = await changed(folder, changes),
    dir = await mkdtemp(join(tmpdir(), 'carbonsense-git-')),
    env = { GIT_INDEX_FILE: join(dir, 'index') };
  try {
    await git(folder, ['read-tree', head], { env });
    for (const f of files) {
      const path = prefix + f.file,
        mode = (await git(folder, ['ls-tree', head, '--', f.file])).split(' ')[0];
      if (!mode) throw new Error(`Git doesn’t know ${f.file} yet. Commit it first.`);
      // With its path, git stores it the way it stores that file: on Windows the endings differ between the folder and the store.
      const blob = (await git(folder, ['hash-object', '-w', '--stdin', '--path', f.file], { input: f.text })).trim();
      await git(folder, ['update-index', '--cacheinfo', `${mode},${blob},${path}`], { env });
    }
    const tree = (await git(folder, ['write-tree'], { env })).trim(),
      commit = (await git(folder, ['commit-tree', tree, '-p', head, '-m', message])).trim();
    let name = '';
    for (let i = 1; i < 100; i++) {
      name = `carbonsense/fix-${i}`;
      try {
        await git(folder, ['branch', '--no-track', name, commit]);
        break;
      } catch (e) {
        if (i === 99 || !/already exists/.test(String(e))) throw e;
      }
    }
    return { branch: name, commit: commit.slice(0, 7) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
