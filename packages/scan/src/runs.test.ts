/** Every fix here really runs: the program before and the program after have to say the same thing, errors included. */
import { execFileSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { beforeAll, expect, it } from 'vitest';
import real from '../../../data/scan-real.json' with { type: 'json' };
import { apply, scan, type Tools } from './index.ts';
import { nodeTools } from './node.ts';
import { JS, PY, type Try } from './programs.ts';
let tools: Tools;
beforeAll(async () => {
  tools = await nodeTools();
});
const fixed = async (path: string, t: Try) => {
  const f = await scan([{ path, text: t.code }], tools);
  return f.filter((x) => x.fix).reduce((s, x) => (s === t.code ? apply(s, x.fix!.edits) : s), t.code);
};
const RUN = `import json,sys
def go(code, calls):
    out = []
    try:
        g = {"__name__": "t"}
        exec(compile(code, "t", "exec"), g)
    except BaseException as e:
        return "WON'T START " + repr(e)
    for c in calls:
        try: out.append(repr(eval(c, g)))
        except BaseException as e: out.append("error " + type(e).__name__)
    return out
print(json.dumps([[go(a, c), go(b, c)] for a, b, c in json.load(sys.stdin)]))`;
it('there are as many programs as the site says', () => {
  expect(PY.length + JS.length).toBe(real.programs.tried);
  expect([...PY, ...JS].filter((t) => t.known)).toHaveLength(real.programs.left);
});
it('Python says the same before and after', async () => {
  const all = await Promise.all(PY.map(async (t) => [t.code, await fixed('a.py', t), t.calls] as const)),
    said = JSON.parse(
      execFileSync('python3', ['-I', '-c', RUN], { input: JSON.stringify(all), encoding: 'utf8' }),
    ) as unknown[][];
  const wrong = PY.flatMap((t, i) => [
    // If a known one comes out right one day, we want to hear that too.
    ...((JSON.stringify(said[i]![0]) === JSON.stringify(said[i]![1])) !== !!t.known
      ? []
      : [`${t.name}: ${JSON.stringify(said[i])}\n${all[i]![1]}`]),
    ...(t.fix !== undefined && t.fix !== (all[i]![0] !== all[i]![1])
      ? [`${t.name}: ${t.fix ? 'no fix' : 'a fix'}`]
      : []),
  ]);
  expect(wrong).toEqual([]);
});
it('JavaScript says the same before and after', async () => {
  const run = (code: string, calls: string[]) =>
    calls.map((c) => {
      try {
        return JSON.stringify(runInNewContext(`${code};${c}`));
      } catch (e) {
        return `error ${(e as Error).name}`;
      }
    });
  const wrong: string[] = [];
  for (const t of JS) {
    const after = await fixed('a.js', t),
      [x, y] = [run(t.code, t.calls), run(after, t.calls)];
    if (JSON.stringify(x) !== JSON.stringify(y)) wrong.push(`${t.name}: ${x} | ${y}\n${after}`);
    if (t.fix !== undefined && t.fix !== (after !== t.code)) wrong.push(`${t.name}: ${t.fix ? 'no fix' : 'a fix'}`);
  }
  expect(wrong).toEqual([]);
});
