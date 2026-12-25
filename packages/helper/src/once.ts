import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { copyFile, mkdtemp, rm, stat, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { sends } from '@cs/repeats/place';
import { git } from './branch.ts';
import { folderAt, me, oneLine } from './main.ts';
import { measure, type Run } from './measure.ts';
import { refuse } from './prove.ts';
type Pass = { at: number; secs: number; joules: number | null };
type Book = { passes: Record<string, Pass>; skipped: number; secs: number };
export type Once = { command: string; folder: string; fresh: number; again: boolean };
const DAY = 864e5;

export function readOnce(args: string[]): Once | { error: string } {
  const cut = args.indexOf('--'),
    flags = cut < 0 ? args : args.slice(0, cut),
    rest = cut < 0 ? [] : args.slice(cut + 1);
  let fresh = 7 * DAY,
    again = false,
    folder = process.cwd();
  for (let i = 0; i < flags.length; i++) {
    const [k, joined] = flags[i]!.split(/=(.*)/s) as [string, string | undefined];
    if (k === '--again') again = true;
    else if (k === '--fresh') {
      const m = /^(\d+)(d|h)$/.exec(joined ?? flags[++i] ?? '');
      if (!m || !Number(m[1])) return { error: 'Say how long a pass counts, like --fresh 7d or --fresh 12h' };
      fresh = Number(m[1]) * (m[2] === 'd' ? DAY : 3600e3);
    } else if (k === '--in') {
      const f = folderAt(joined ?? flags[++i] ?? '');
      if ('error' in f) return f;
      folder = f.folder;
    } else return { error: `We don’t know ${k}. Put your command after two dashes: --` };
  }
  if (!rest.length) return { error: `Put your command after two dashes, like: ${me()} once -- npm test` };
  const command = oneLine(rest),
    no = refuse(command);
  if (no) return { error: no };
  const out =
    sends({ id: '', name: '', steps: [{ name: '', uses: '', run: command }] }) ||
    /\b(npm run|yarn|pnpm|bun run|make) (run )?\S*(deploy|publish|release|upload)\S*/i.exec(command)?.[0];
  if (out)
    return {
      error: `“${out}” sends something out, and skipping that could leave it unsent. once is for checks and tests.`,
    };
  return { command, folder, fresh, again };
}
/**
 * One number for everything the command could read here: every file git knows or would add, the settings files it ignores, which
 * packages are installed, the command itself and the kind of computer. It uses its own list and its own store, so the project's stay as they are.
 */
export async function fingerprint(folder: string, command: string) {
  const top = (await git(folder, ['rev-parse', '--show-toplevel'])).trim(),
    at = async (p: string) => resolve(folder, (await git(folder, ['rev-parse', '--git-path', p])).trim()),
    index = await at('index'),
    objects = await at('objects'),
    dir = await mkdtemp(join(tmpdir(), 'carbonsense-once-'));
  try {
    const env = {
      GIT_INDEX_FILE: join(dir, 'index'),
      GIT_OBJECT_DIRECTORY: join(dir, 'objects'),
      GIT_ALTERNATE_OBJECT_DIRECTORIES: objects,
    };
    mkdirSync(env.GIT_OBJECT_DIRECTORY);
    // A copy of the list saves reading files that haven't changed.
    if (existsSync(index)) {
      await copyFile(index, env.GIT_INDEX_FILE);
      // Git trusts a file's time and size only when the file is older than the list. A copy is newer than the list it came from, so without
      // the old time a quick edit of the same length would go unseen, and a check would be skipped that has to run.
      const old = Math.floor((await stat(index)).mtimeMs / 1000);
      await utimes(env.GIT_INDEX_FILE, old, old);
    }
    await git(top, ['add', '-A'], { env });
    const h = createHash('sha256').update((await git(top, ['write-tree'], { env })).trim());
    for (const d of new Set([top, folder]))
      for (const f of ['.env', '.env.local', '.env.test', 'node_modules/.package-lock.json', '.venv/pyvenv.cfg'])
        if (existsSync(join(d, f))) h.update(`\0${f}\0`).update(readFileSync(join(d, f)));
    const where = (await git(folder, ['rev-parse', '--show-prefix'])).trim();
    return h.update(JSON.stringify([command, where, process.platform, process.arch, process.version])).digest('hex');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const secs = (s: number) =>
    s < 1
      ? 'less than a second'
      : s < 1.5
        ? 'a second'
        : s < 90
          ? `${Math.round(s)} seconds`
          : `${Math.round(s / 60)} minutes`,
  when = (t: number) =>
    new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
type Tools = { run?: (c: string, folder: string) => Promise<Run>; now?: () => number };
export async function once(o: Once, print: (s: string) => void, t: Tools = {}) {
  const now = t.now ?? Date.now,
    run = t.run ?? ((c, f) => measure(c, f, { limit: 86400, show: true }));
  let key = '',
    file = '',
    book: Book = { passes: {}, skipped: 0, secs: 0 };
  try {
    key = await fingerprint(o.folder, o.command);
    file = resolve(o.folder, (await git(o.folder, ['rev-parse', '--git-path', 'carbonsense.json'])).trim());
    const old = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Book) : null;
    if (old?.passes) book = { passes: old.passes, skipped: Number(old.skipped) || 0, secs: Number(old.secs) || 0 };
  } catch {
    if (!key) print('This folder isn’t a git project, so we can’t tell whether something changed. Running it.');
  }
  const save = () => {
    // Written next to it first, so stopping halfway never leaves half a file.
    writeFileSync(`${file}.new`, JSON.stringify(book));
    renameSync(`${file}.new`, file);
  };
  const p = key ? book.passes[key] : undefined;
  if (p && !o.again && now() - p.at < o.fresh && now() >= p.at) {
    book.skipped++;
    book.secs += p.secs;
    save();
    print(`Skipped. It passed on exactly these files on ${when(p.at)}.`);
    print(
      `That run took ${secs(p.secs)}${p.joules ? ` and about ${p.joules < 10 ? p.joules.toFixed(1) : Math.round(p.joules)} joules of processor energy (Measured then)` : ''}.`,
    );
    if (book.skipped > 1)
      print(`Skipped here so far: ${book.skipped} runs. They took ${secs(book.secs)} when they last ran.`);
    print('To run it anyway, add --again before the two dashes.');
    return 0;
  }
  const began = now(),
    m = await run(o.command, o.folder);
  if (m.code !== 0) {
    if (key) {
      delete book.passes[key];
      save();
    }
    print(`It ended with code ${m.code}. A failed run is never remembered, so next time it runs again.`);
    return m.code;
  }
  if (!key) return 0;
  // If a file changed while it ran, nobody knows which version it checked.
  if ((await fingerprint(o.folder, o.command)) !== key) {
    print('It passed, but files changed while it ran. We won’t count on it.');
    return 0;
  }
  const kept = Object.entries(book.passes)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, 199);
  book.passes = Object.fromEntries(kept);
  book.passes[key] = { at: began, secs: m.wall, joules: m.joules !== null && m.covered > 0.9 ? m.joules : null };
  save();
  print('Passed. Until a file changes, it doesn’t have to run again.');
  return 0;
}
