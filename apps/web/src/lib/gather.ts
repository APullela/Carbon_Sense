import { isLock, wanted, type SourceFile } from '@cs/scan';
export type Got = {
  name: string;
  files: SourceFile[];
  all: number;
  /** Paths of the lock files, so we know whether packages can be kept. */ locks?: string[];
  from: 'files' | 'github' | 'sample' | 'helper';
  note?: string;
};
const MOST = 3000;
async function read(
  list: { path: string; file: File }[],
  name: string,
  all: number,
  locks = list.map((x) => x.path).filter(isLock),
): Promise<Got> {
  const keep = list.filter((x) => wanted(x.path, x.file.size)),
    files = await Promise.all(keep.slice(0, MOST).map(async (x) => ({ path: x.path, text: await x.file.text() })));
  return {
    name,
    files,
    all,
    locks,
    from: 'files',
    note: keep.length > MOST ? `Only the first ${MOST.toLocaleString('en-US')} files were read.` : undefined,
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
    top = strip(all.map((x) => x.path));
  return read(
    all.map((x) => ({ ...x, path: top ? x.path.slice(top.length + 1) : x.path })),
    top || (all.length === 1 ? all[0]!.file.name : 'Your files'),
    all.length,
  );
}
/** From a drop. Folders are opened, except the ones nobody wrote by hand. */
export async function fromDrop(data: DataTransfer) {
  const tops = [...data.items].map((i) => i.webkitGetAsEntry?.()).filter((x): x is FileSystemEntry => !!x);
  if (!tops.length) return fromInput(data.files);
  const out: { path: string; file: File }[] = [];
  const locks: string[] = [];
  let all = 0;
  const walk = async (e: FileSystemEntry, at: string): Promise<void> => {
    if (all > 60000) return;
    if (e.isFile) {
      all++;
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
  const m = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/.*)?$/.exec(typed.trim());
  if (!m) throw new Error('Type it like owner/name, or paste the address from GitHub.');
  const repo = `${m[1]}/${m[2]}`;
  const r = await fetch(`https://api.github.com/repos/${repo}/git/trees/HEAD?recursive=1`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]),
    headers: { accept: 'application/vnd.github+json' },
  }).catch((e: unknown) => {
    if (signal.aborted) throw e;
    throw new Error('GitHub didn’t answer. Check your internet, or drop a folder instead.');
  });
  if (r.status === 404 || r.status === 409) throw new Error('GitHub can’t find a public repo with that name.');
  if (r.status === 403 || r.status === 429)
    throw new Error(
      'GitHub says too many people on your internet connection have asked this hour. Try again later, or drop a folder.',
    );
  if (!r.ok) throw new Error(`GitHub answered ${r.status}. Try again.`);
  const t = (await r.json()) as { tree: { path: string; type: string; size?: number }[]; truncated?: boolean },
    blobs = t.tree.filter((x) => x.type === 'blob'),
    keep = blobs.filter((x) => wanted(x.path, x.size ?? 0)),
    most = 400,
    take = keep.slice(0, most),
    files: SourceFile[] = [];
  let at = 0,
    lost = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (at < take.length) {
        const f = take[at++]!;
        say(`Reading ${files.length + 1} of ${take.length} files`);
        const x = await fetch(
          `https://raw.githubusercontent.com/${repo}/HEAD/${f.path.split('/').map(encodeURIComponent).join('/')}`,
          { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) },
        ).catch((e: unknown) => {
          if (signal.aborted) throw e;
          return null;
        });
        if (x?.ok) files.push({ path: f.path, text: await x.text() });
        else lost++;
      }
    }),
  );
  const notes = [
    keep.length > most || t.truncated ? `This repo is big, so only the first ${most} code files were read.` : '',
    lost ? `${lost} files didn’t arrive.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return {
    name: m[2]!,
    files: files.sort((a, b) => a.path.localeCompare(b.path)),
    all: blobs.length,
    locks: blobs.map((x) => x.path).filter(isLock),
    from: 'github',
    note: notes || undefined,
  };
}
