import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
export type Run = {
  code: number;
  late: boolean;
  wall: number;
  cpu: number;
  joules: number | null;
  covered: number;
  tail: string;
};
const SCRIPT =
  [new URL('./measure.py', import.meta.url), new URL('../src/measure.py', import.meta.url)]
    .map((u) => fileURLToPath(u))
    .find(existsSync) ?? '';
const PYTHON = ['/usr/bin/python3', '/opt/homebrew/bin/python3', '/usr/local/bin/python3'].find(existsSync);
/** The chip, and nothing else about the computer. */
export function machine() {
  const m = cpus()[0]?.model ?? '';
  const a = /Apple M\d+( (Pro|Max|Ultra))?/.exec(m);
  return a
    ? a[0]
    : process.platform === 'darwin'
      ? 'Intel Mac'
      : process.platform === 'linux'
        ? 'Linux PC'
        : process.platform === 'win32'
          ? 'Windows PC'
          : 'Other computer';
}
/** Runs a command once in `folder`. `show` lets its words through to the terminal. */
export async function measure(
  command: string,
  folder: string,
  o: { limit?: number; signal?: AbortSignal; show?: boolean } = {},
): Promise<Run> {
  if (!PYTHON || !SCRIPT)
    throw new Error('Measuring needs Python 3. On a Mac, this command installs it: xcode-select --install');
  const dir = await mkdtemp(join(tmpdir(), 'carbonsense-log-')),
    log = join(dir, 'out.txt');
  try {
    const out = await new Promise<string>((ok, no) => {
      const c = spawn(PYTHON, ['-I', SCRIPT, String(o.limit ?? 600), o.show ? '-' : log, command], {
        cwd: folder,
        stdio: ['ignore', 'pipe', o.show ? 'inherit' : 'pipe'],
        env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
      });
      let text = '',
        bad = '';
      c.stdout!.on('data', (d: Buffer) => {
        text += d;
      });
      c.stderr?.on('data', (d: Buffer) => {
        bad += d;
      });
      const stop = () => c.kill('SIGTERM');
      o.signal?.addEventListener('abort', stop, { once: true });
      c.on('error', no);
      c.on('close', (code) => {
        o.signal?.removeEventListener('abort', stop);
        if (o.signal?.aborted) no(new Error('Stopped'));
        else if (code) no(new Error(bad.trim().split('\n').at(-1) || `The measuring script stopped with ${code}`));
        else ok(text);
      });
    });
    const r = JSON.parse(out.trim().split('\n').at(-1)!) as Omit<Run, 'tail'>;
    return { ...r, tail: o.show ? '' : (await readFile(log, 'utf8').catch(() => '')).slice(-1500) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
