import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { emitKeypressEvents } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { kwh, twoDigits } from '@cs/energy';
import { clock } from '@cs/grid';
import { getGrid } from './grid.ts';
import { measure } from './measure.ts';
import { refuse } from './prove.ts';
import { once, readOnce } from './once.ts';
import { serve } from './server.ts';
import { nextTime, parseLength, parseTime, plan, say } from './wait.ts';
/** What people type to start this. From the CarbonSense folder that's an npm command, because the short one works only once it's published. */
export const me = () => (process.env.CARBONSENSE_FROM === 'npm' ? 'npm run helper --' : 'npx carbonsense');
const help = () => `CarbonSense

  ${me() === 'npx carbonsense' ? `${me()}\n      Opens CarbonSense for the folder you’re in.` : `${me()} ../my-project\n      Opens CarbonSense for that folder.`} It can scan it, and measure a fix.

  ${me()} run --by 8am --for 3h -- npm run train
      Waits for the cleanest hours before 8 AM, then runs the command after the two dashes.
      --by   when it must be finished, in Virginia time. Leave it out for any time in 24 hours
      --for  how long it takes, like 3h, 90m or 1h30m
      --in   the folder to run it in. Leave it out for the folder you’re in

  ${me()} once -- npm test
      Runs the command, unless it already passed on exactly these files. For checks and tests, not for things that send or publish.
      --fresh  run it anyway after this long, like 7d or 12h. It’s 7 days when you leave it out
      --again  run it now, whatever happened before
      --in     the folder to run it in

It only listens on this computer. It refuses commands that say sudo.`;
const print = (s = '') => process.stdout.write(`${s}\n`);
/** One word stays as typed, so "a && b" in quotes works. Many words are quoted again, so spaces in file names survive. */
export const oneLine = (words: string[], windows = process.platform === 'win32') =>
  words.length === 1
    ? words[0]!
    : words
        .map((x) =>
          /^[\w@%+=:,./-]+$/.test(x)
            ? x
            : // Windows knows only the double ones.
              windows
              ? `"${x.replace(/"/g, '""')}"`
              : `'${x.replace(/'/g, `'\\''`)}'`,
        )
        .join(' ');
/** The folder after `--in`, seen from where the person typed it. Says what is wrong if it can't be used. */
export function folderAt(v: string): { folder: string } | { error: string } {
  if (!v) return { error: 'Say which folder, like --in ~/my-project' };
  const folder = resolve(process.env.INIT_CWD ?? process.cwd(), v.replace(/^~(?=\/|$)/, homedir()));
  return existsSync(folder) && statSync(folder).isDirectory()
    ? { folder }
    : { error: `There is no folder at ${folder}` };
}
export function readRun(args: string[]) {
  const cut = args.indexOf('--'),
    flags = cut < 0 ? args : args.slice(0, cut),
    rest = cut < 0 ? [] : args.slice(cut + 1);
  let by: number | null = null,
    length: number | null = null,
    folder = '';
  for (let i = 0; i < flags.length; i++) {
    const [k, joined] = flags[i]!.split(/=(.*)/s) as [string, string | undefined],
      v = joined ?? flags[++i] ?? '';
    if (k === '--by') {
      by = parseTime(v);
      if (by === null) return { error: `“${v}” isn’t a time we know. Try 8am or 20:00.` };
    } else if (k === '--for') {
      length = parseLength(v);
      if (length === null) return { error: `“${v}” isn’t a length we know. Try 3h or 90m.` };
    } else if (k === '--in') {
      const f = folderAt(v);
      if ('error' in f) return f;
      folder = f.folder;
    } else return { error: `We don’t know ${k}. Put your command after two dashes: --` };
  }
  if (!rest.length) return { error: `Put your command after two dashes, like: ${me()} run --for 3h -- npm run build` };
  if (length === null) return { error: 'Say how long it takes, like --for 3h' };
  if (length > 24) return { error: 'We can only see 24 hours ahead, so --for can be 24h at most.' };
  const command = oneLine(rest),
    no = refuse(command);
  return no ? { error: no } : { by, length, command, folder: folder || process.cwd() };
}
async function runLater(args: string[]) {
  const r = readRun(args);
  if ('error' in r) {
    print(r.error);
    return 2;
  }
  print('Asking for the next 24 hours of the grid. The first time can take a minute.');
  const grid = await getGrid(),
    now = new Date(),
    by = r.by === null ? null : nextTime(now, r.by),
    p = plan(grid, now, r.length, by);
  print(say(p, by));
  print(`Command: ${r.command}`);
  print(`Folder: ${r.folder}`);
  let awake: ReturnType<typeof spawn> | null = null;
  if (process.platform === 'darwin') {
    awake = spawn('/usr/bin/caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore' });
    awake.on('error', () => {});
  }
  if (p.why === 'wait') {
    print(
      process.platform === 'darwin'
        ? 'Your Mac will stay awake. Keep it plugged in with the lid open.'
        : 'Keep this computer awake and this window open.',
    );
    print(process.stdin.isTTY ? 'Press R to run it now, or C to cancel.' : 'Press Ctrl+C to cancel.');
    const pick = await waitFor(p.start);
    if (pick === 'cancel') {
      print('Canceled. Nothing ran.');
      awake?.kill();
      return 130;
    }
    print(pick === 'now' ? 'Running it now.' : `It’s ${clock(p.start)}. Starting.`);
    if (pick === 'now') p.why = 'now-is-fine';
  }
  const stop = new AbortController(),
    end = () => stop.abort();
  process.on('SIGINT', end);
  try {
    const m = await measure(r.command, r.folder, { limit: 86400, show: true, signal: stop.signal });
    print();
    if (m.code !== 0) print(`Your command stopped with code ${m.code}.`);
    if (m.joules === null || m.covered < 0.9) print('We couldn’t measure its energy on this computer.');
    else {
      const k = kwh(m.joules / m.covered);
      print(
        m.joules < 0.1
          ? 'It used less than a tenth of a joule of processor energy (Measured).'
          : `It used about ${k < 0.001 ? `${twoDigits(m.joules)} joules` : `${twoDigits(k)} kWh`} of processor energy (Measured).`,
      );
      if (p.why === 'wait') {
        const g = k * (p.now - p.then);
        print(
          g < 0.1
            ? 'By the forecast, waiting made less than a tenth of a gram of difference. This job is small.'
            : `By the forecast, that’s about ${twoDigits(g)} g less CO₂ than starting right away (Estimate).`,
        );
      }
    }
    return m.code;
  } catch (e) {
    print(e instanceof Error ? e.message : 'It stopped.');
    return 1;
  } finally {
    process.off('SIGINT', end);
    awake?.kill();
  }
}
function waitFor(until: Date) {
  return new Promise<'time' | 'now' | 'cancel'>((ok) => {
    const tty = process.stdin.isTTY,
      done = (x: 'time' | 'now' | 'cancel') => {
        clearInterval(t);
        process.off('SIGINT', stop);
        if (tty) {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.off('keypress', key);
        }
        ok(x);
      },
      stop = () => done('cancel'),
      key = (_: string, k: { name?: string; ctrl?: boolean }) => {
        if (k.name === 'r') done('now');
        else if (k.name === 'c') done('cancel');
      },
      t = setInterval(() => {
        if (Date.now() >= until.getTime()) done('time');
      }, 1000);
    process.on('SIGINT', stop);
    if (tty) {
      emitKeypressEvents(process.stdin);
      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.on('keypress', key);
    }
  });
}
async function open(args: string[]) {
  const site = [new URL('../site', import.meta.url)]
    .map((u) => fileURLToPath(u))
    .find((p) => existsSync(`${p}/scan.html`));
  if (!site) {
    print('The helper’s page hasn’t been built yet. In the CarbonSense folder, run: npm run helper');
    return 1;
  }
  let s;
  try {
    s = await serve(process.cwd(), site);
  } catch (e) {
    print(e instanceof Error ? e.message : 'It couldn’t start.');
    return 1;
  }
  print(
    `CarbonSense is open for this folder:\n  ${process.cwd()}\n\nIf your browser didn’t open, go to:\n  ${s.url}\n\nOnly this computer can reach it. Press Ctrl+C to stop.`,
  );
  if (!args.includes('--no-open')) {
    const [open, ...first] =
        process.platform === 'darwin'
          ? ['/usr/bin/open']
          : process.platform === 'win32'
            ? ['rundll32', 'url.dll,FileProtocolHandler']
            : ['xdg-open'],
      b = spawn(open!, [...first, s.url], { stdio: 'ignore', detached: true });
    b.on('error', () => {});
    b.unref();
  }
  await new Promise<void>((ok) => {
    process.once('SIGINT', ok);
    process.once('SIGTERM', ok);
  });
  await s.close();
  print('\nStopped.');
  return 0;
}
export async function main(args: string[]): Promise<number> {
  if (args[0] === 'run') return runLater(args.slice(1));
  if (args[0] === 'once') {
    const r = readOnce(args.slice(1));
    if ('error' in r) {
      print(r.error);
      return 2;
    }
    return once(r, print);
  }
  if (!args.length || args[0] === '--no-open') return open(args);
  print(help());
  return /^(-h|--help|help)$/.test(args[0]!) ? 0 : 2;
}
