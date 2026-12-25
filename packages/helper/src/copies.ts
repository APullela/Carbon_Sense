import { constants, existsSync } from 'node:fs';
import { cp, lstat, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, isAbsolute, join, normalize, parse, relative, sep } from 'node:path';
import { apply } from '@cs/scan/patch';
import type { Edit } from '@cs/scan';
export type Change = { file: string; edits: Edit[] };
/** Refuses anything that points outside the project, even through a link. */
export async function inside(folder: string, file: string) {
  if (
    typeof file !== 'string' ||
    !file ||
    file.includes('\0') ||
    isAbsolute(file) ||
    normalize(file).split(sep).includes('..')
  )
    throw new Error('That file isn’t in this project.');
  const full = join(folder, file),
    real = await realpath(full).catch(() => {
      throw new Error(`${file} isn’t there any more. Scan again.`);
    }),
    root = await realpath(folder),
    rel = relative(root, real);
  if (rel.startsWith('..') || isAbsolute(rel) || (await lstat(full)).isSymbolicLink())
    throw new Error('That file isn’t in this project.');
  return full;
}
export async function changed(folder: string, changes: Change[]) {
  const out: { file: string; text: string }[] = [];
  for (const c of changes) {
    const raw = await readFile(await inside(folder, c.file)),
      text = raw.toString('utf8'),
      n = text.split('\n').length;
    // Written back, letters we can't read would be gone for good.
    if (!Buffer.from(text).equals(raw)) throw new Error(`${c.file} isn’t saved as UTF-8, so we leave it alone.`);
    for (const e of c.edits)
      if (
        !Number.isInteger(e.line) ||
        !Number.isInteger(e.remove) ||
        e.line < 1 ||
        e.remove < 0 ||
        e.line + e.remove > n + 1 ||
        !Array.isArray(e.add) ||
        e.add.some((x) => typeof x !== 'string')
      )
        throw new Error('That change doesn’t fit the file any more. Scan again.');
    out.push({ file: c.file, text: apply(text, c.edits) });
  }
  return out;
}
/** Big or private places nobody means to copy. */
export function checkFolder(folder: string) {
  if (
    [
      homedir(),
      // The whole disk: / here, C:\ on Windows.
      parse(folder).root,
      '/Users',
      '/tmp',
      join(homedir(), 'Desktop'),
      join(homedir(), 'Documents'),
      join(homedir(), 'Downloads'),
    ].includes(folder)
  )
    throw new Error(`${folder} isn’t a project. Go into your project’s folder first.`);
}
/** Two copies in a temporary folder: one as it is, one with the fix. The project itself is only read. */
export async function twoCopies(folder: string, changes: Change[]) {
  checkFolder(folder);
  const fixed = await changed(folder, changes);
  if (!fixed.length) throw new Error('There is no fix to measure yet.');
  const root = await mkdtemp(join(tmpdir(), 'carbonsense-')),
    done = () => rm(root, { recursive: true, force: true });
  try {
    // Same length names, so nothing about the two folders differs but the fix.
    const [before, after] = ['one', 'two'].map((x) => join(root, x, basename(folder))) as [string, string];
    for (const to of [before, after])
      await cp(folder, to, {
        recursive: true,
        verbatimSymlinks: true,
        mode: constants.COPYFILE_FICLONE,
        // A running program can leave a socket in the folder. That's a phone line, not a file, and nobody can copy it.
        filter: async (s) => {
          if (basename(s) === '.git') return false;
          const x = await lstat(s);
          return x.isFile() || x.isDirectory() || x.isSymbolicLink();
        },
      });
    for (const f of fixed) await writeFile(join(after, f.file), f.text);
    if (!existsSync(before)) throw new Error('The copy didn’t work.');
    return { before, after, done };
  } catch (e) {
    await done();
    throw e;
  }
}
