import { projectOf } from '@cs/repeats';
import { isLock, isTest, mostlyIn, wanted, type SourceFile } from '@cs/scan';
import { askGitHub, ENOUGH, NoAnswer } from './github';
import { within } from './within.ts';
export type Got = {
  name: string;
  files: SourceFile[];
  all: number;
  /** Paths of the lock files, so we know whether packages can be kept. */ locks?: string[];
  from: 'files' | 'github' | 'sample' | 'helper';
  note?: string;
  /** The language of most of it, when we can’t read that one. */ mostly?: string;
  /** We know that some of its files are missing here. */ part?: boolean;
  /** owner/name, when it came from GitHub. */ repo?: string;
};
const MOST = 3000;
async function read(
  list: { path: string; file: File }[],
  name: string,
  paths: string[],
  locks = list.map((x) => x.path).filter(isLock),
): Promise<Got> {
  const keep = list.filter((x) => wanted(x.path, x.file.size)),
    texts = await Promise.all(
      // A file can be gone or locked by the time we get to it. The others still count.
      keep.slice(0, MOST).map(async (x) => ({ path: x.path, text: await x.file.text().catch(() => null) })),
    ),
    files = texts.filter((x): x is SourceFile => x.text !== null),
    lost = texts.length - files.length;
  return {
    name,
    files,
    all: paths.length,
    locks,
    from: 'files',
    mostly: mostlyIn(paths)?.lang,
    note:
      [
        keep.length > MOST ? `Only the first ${MOST.toLocaleString('en-US')} files were read.` : '',
        lost ? `${lost} ${lost === 1 ? 'file' : 'files'} couldn’t be read.` : '',
      ]
        .filter(Boolean)
        .join(' ') || undefined,
  };
}
const strip = (paths: string[]) => {
  const first = paths[0]?.split('/')[0] ?? '';
  return first && paths.every((p) => p.startsWith(`${first}/`)) ? first : '';
};
/** From the file chooser, with or without a folder. */
export async function fromInput(list: FileList) {
  const all = [...list].map((file) => ({
      path: (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name,
      file,
    })),
    top = strip(all.map((x) => x.path)),
    mine = all.map((x) => ({ ...x, path: top ? x.path.slice(top.length + 1) : x.path }));
  return read(
    mine,
    top || (all.length === 1 ? all[0]!.file.name : 'Your files'),
    mine.map((x) => x.path),
  );
}
/** From a drop. Folders are opened, except the ones nobody wrote by hand. */
export async function fromDrop(data: DataTransfer) {
  const tops = [...data.items].map((i) => i.webkitGetAsEntry?.()).filter((x): x is FileSystemEntry => !!x);
  if (!tops.length) return fromInput(data.files);
  const out: { path: string; file: File }[] = [];
  const locks: string[] = [],
    all: string[] = [];
  const walk = async (e: FileSystemEntry, at: string): Promise<void> => {
    if (all.length > 60000) return;
    if (e.isFile) {
      all.push(at);
      if (isLock(at)) locks.push(at);
      if (!wanted(at, 1)) return;
      await new Promise<void>((ok) =>
        (e as FileSystemFileEntry).file(
          (file) => {
            out.push({ path: at, file });
            ok();
          },
          () => ok(),
        ),
      );
      return;
    }
    if (at && !wanted(`${at}/x.py`, 1)) return;
    const r = (e as FileSystemDirectoryEntry).createReader();
    for (;;) {
      const part = await new Promise<FileSystemEntry[]>((ok) => r.readEntries(ok, () => ok([])));
      if (!part.length) break;
      for (const c of part) await walk(c, at ? `${at}/${c.name}` : c.name);
    }
  };
  const one = tops.length === 1 && tops[0]!.isDirectory;
  for (const t of tops) await walk(t, one ? '' : t.name);
  return read(out, one ? tops[0]!.name : tops.length === 1 ? tops[0]!.name : 'Your files', all, locks);
}
/** Reads a public repo straight from GitHub to this browser. Our server never sees it. */
export async function fromGitHub(typed: string, signal: AbortSignal, say: (s: string) => void): Promise<Got> {
  const repo = projectOf(typed);
  if (!repo) throw new Error('Type it like owner/project, or paste the address from GitHub.');
  const t = await askGitHub<{ tree: { path: string; type: string; size?: number }[]; truncated?: boolean }>(
      `${repo}/git/trees/HEAD?recursive=1`,
      signal,
      (v) => Array.isArray(v?.tree),
      'Until then you can scan your own files.',
    ),
    blobs = t.tree.filter((x) => x.type === 'blob'),
    // Only so many are read, and the scanner says nothing about tests. So those come last.
    keep = blobs
      .filter((x) => wanted(x.path, x.size ?? 0))
      .sort((a, b) => Number(isTest(a.path)) - Number(isTest(b.path))),
    most = 400,
    take = keep.slice(0, most),
    files: SourceFile[] = [];
  let at = 0,
    lost = 0,
    enough = false;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (at < take.length) {
        const f = take[at++]!;
        say(`Reading ${files.length + 1} of ${take.length} files`);
        const x = await fetch(
          `https://raw.githubusercontent.com/${repo}/HEAD/${f.path.split('/').map(encodeURIComponent).join('/')}`,
          { signal: within(20_000, signal) },
        ).catch((e: unknown) => {
          if (signal.aborted) throw e;
          return null;
        });
        enough ||= x?.status === 429;
        const text = x?.ok ? await x.text().catch(() => null) : null;
        if (text !== null) files.push({ path: f.path, text });
        else lost++;
      }
    }),
  );
  if (take.length && !files.length)
    throw new NoAnswer(
      enough
        ? `${ENOUGH} Until then you can scan your own files.`
        : 'GitHub has files for us, but none arrived. Your network may block them. You can scan your own files instead.',
    );
  const notes = [
    keep.length > most
      ? `This repo is big, so only ${most} of its ${keep.length.toLocaleString('en-US')} code files were read.`
      : '',
    t.truncated ? 'It has so many files that GitHub only told us about some of them.' : '',
    lost ? `${lost} ${lost === 1 ? 'file' : 'files'} didn’t arrive.${enough ? ` ${ENOUGH}` : ''}` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return {
    name: repo.split('/')[1]!,
    repo,
    files: files.sort((a, b) => a.path.localeCompare(b.path)),
    all: blobs.length,
    locks: blobs.map((x) => x.path).filter(isLock),
    from: 'github',
    mostly: mostlyIn(blobs.map((x) => x.path))?.lang,
    note: notes || undefined,
    part: !!notes,
  };
}
