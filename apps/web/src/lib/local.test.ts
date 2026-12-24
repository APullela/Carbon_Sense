import { afterEach, expect, test, vi } from 'vitest';
import { prove, type Step } from './local';
const answer = (...steps: object[]) => {
  vi.stubGlobal('location', { hostname: 'localhost', hash: '', pathname: '/' });
  vi.stubGlobal('sessionStorage', { getItem: () => 'x'.repeat(24), setItem: () => {} });
  vi.stubGlobal('fetch', async () => new Response(steps.map((s) => `${JSON.stringify(s)}\n`).join('')));
};
const read = async () => {
  const got: Step[] = [];
  for await (const s of prove('/a', 'npm test', [], new AbortController().signal)) got.push(s);
  return got.map((s) => s.kind);
};
afterEach(() => vi.unstubAllGlobals());
test('a helper that stops in the middle says so, and never leaves the page waiting', async () => {
  answer({ kind: 'copy' }, { kind: 'run', done: 3, all: 24, left: 40 });
  await expect(read()).rejects.toThrow('The helper stopped');
  answer();
  await expect(read()).rejects.toThrow('The helper stopped');
});
test('a finished answer is just finished', async () => {
  answer({ kind: 'copy' }, { kind: 'broken', which: 'after', tail: '', late: false });
  expect(await read()).toEqual(['copy', 'broken']);
});
