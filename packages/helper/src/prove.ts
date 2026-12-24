import { createHash } from 'node:crypto';
import { compare, trim, type Range, type Verdict } from '@cs/energy';
import { twoCopies, type Change } from './copies.ts';
import { machine, measure, type Run } from './measure.ts';
export type Proof = {
  answer: Verdict['answer'];
  runs: number;
  before: Range;
  after: Range;
  percent: Range;
  how: 'measured' | 'estimated';
  machine: string;
  at: string;
  pairs: [number, number][];
  wall: { before: number; after: number };
  fix: string;
};
export type Step =
  | { kind: 'copy' }
  | { kind: 'check'; which: 'before' | 'after' }
  | { kind: 'run'; done: number; all: number; left: number }
  | { kind: 'broken'; which: 'before' | 'after'; tail: string; late: boolean }
  | { kind: 'done'; proof: Proof }
  | { kind: 'error'; message: string };
export const RUNS = 12;
/** Words people type that we never run (SPEC 9.3). */
export function refuse(command: string): string | null {
  if (typeof command !== 'string' || !command.trim()) return 'Type a command first.';
  if (command.length > 500 || /[\0\n\r]/.test(command)) return 'Use one short command on one line.';
  return /(^|[\s;&|(`/])(sudo|doas|su|pkexec)(\s|$)/.test(command)
    ? 'CarbonSense refuses commands that say sudo.'
    : null;
}
const mid = (v: number[]) => {
  const s = [...v].sort((a, b) => a - b),
    m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
function range(v: number[], unit: Range['unit']): Range {
  const s = [...v].sort((a, b) => a - b),
    k = Math.max(1, trim(s.length));
  return { low: s[k - 1]!, middle: mid(v), high: s[s.length - k]!, unit };
}
/** Energy counts only if we caught nearly all of the work. What was missed is added in proportion. */
export function summary(b: Run[], a: Run[], fix: string, at = new Date()): Proof {
  const real = [...b, ...a].every((r) => r.joules !== null && r.joules > 0 && r.covered >= 0.9),
    v = (r: Run) => (real ? r.joules! / r.covered : r.cpu),
    x = b.map(v),
    y = a.map(v),
    c = compare(x, y),
    unit = real ? 'joules' : 'cpu-seconds';
  return {
    answer: c.answer,
    runs: c.runs,
    before: range(x, unit),
    after: range(y, unit),
    percent: c.percent,
    how: real ? 'measured' : 'estimated',
    machine: machine(),
    at: at.toISOString(),
    pairs: x.map((p, i) => [p, y[i]!]),
    wall: { before: mid(b.map((r) => r.wall)), after: mid(a.map((r) => r.wall)) },
    fix,
  };
}
/** The same fix always gets the same name, so it can't be counted twice. The code itself can't be read back from it. */
export const fixName = (c: Change[]) =>
  createHash('sha256')
    .update(JSON.stringify(c.map((x) => [x.file, x.edits]).sort()))
    .digest('hex')
    .slice(0, 32);
export async function* prove(
  folder: string,
  command: string,
  changes: Change[],
  o: { runs?: number; limit?: number; signal?: AbortSignal; measure?: typeof measure } = {},
): AsyncGenerator<Step> {
  const no = refuse(command);
  if (no) {
    yield { kind: 'error', message: no };
    return;
  }
  const m = o.measure ?? measure,
    n = o.runs ?? RUNS,
    limit = o.limit ?? 600;
  yield { kind: 'copy' };
  const c = await twoCopies(folder, changes);
  try {
    let one = 0;
    for (const which of ['before', 'after'] as const) {
      yield { kind: 'check', which };
      const r = await m(command, c[which], { limit, signal: o.signal });
      one += r.wall;
      if (r.code !== 0 || r.late) {
        yield { kind: 'broken', which, tail: r.tail, late: r.late };
        return;
      }
    }
    const b: Run[] = [],
      a: Run[] = [];
    for (let i = 0; i < n; i++) {
      // Turns: before then after, then after then before, so heat and other apps touch both the same.
      for (const which of i % 2 ? (['after', 'before'] as const) : (['before', 'after'] as const)) {
        const done = a.length + b.length;
        yield { kind: 'run', done, all: n * 2, left: (one / 2) * (n * 2 - done) };
        const r = await m(command, c[which], { limit, signal: o.signal });
        if (r.code !== 0 || r.late) {
          yield { kind: 'broken', which, tail: r.tail, late: r.late };
          return;
        }
        (which === 'before' ? b : a).push(r);
      }
    }
    yield { kind: 'done', proof: summary(b, a, fixName(changes)) };
  } finally {
    await c.done();
  }
}
