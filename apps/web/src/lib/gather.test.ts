import { afterEach, expect, test, vi } from 'vitest';
import { fromGitHub, fromInput } from './gather';
afterEach(() => vi.unstubAllGlobals());
test('any address GitHub shows for a project works', async () => {
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(url);
    return url.includes('/git/trees/')
      ? Response.json({ tree: [{ path: 'a.py', type: 'blob', size: 5 }] })
      : new Response('x = 1');
  });
  for (const typed of [
    'owner/name',
    ' https://github.com/owner/name ',
    'git@github.com:owner/name.git',
    'github.com/owner/name.git',
    'https://github.com/owner/name?tab=readme-ov-file',
    'https://github.com/owner/name#readme',
    'https://github.com/owner/name/tree/main/src',
  ]) {
    asked.length = 0;
    const got = await fromGitHub(typed, new AbortController().signal, () => {});
    expect(asked[0], typed).toContain('/repos/owner/name/git/trees/');
    expect(got.name).toBe('name');
    expect(got.files).toHaveLength(1);
  }
  await expect(fromGitHub('name', new AbortController().signal, () => {})).rejects.toThrow('owner/project');
});
test('one file that can’t be read doesn’t stop the others', async () => {
  const bad = new File(['x'], 'bad.py');
  bad.text = () => Promise.reject(new Error('NotReadableError'));
  const got = await fromInput([new File(['x = 1'], 'good.py'), bad] as unknown as FileList);
  expect(got.files.map((f) => f.path)).toEqual(['good.py']);
  expect(got.note).toBe('1 file couldn’t be read.');
});
test('from a big project the tests are read last', async () => {
  const asked: string[] = [],
    tree = [
      ...Array.from({ length: 390 }, (_, i) => `a/tests/test_${i}.py`),
      ...Array.from({ length: 50 }, (_, i) => `src/${i}.py`),
    ].map((path) => ({ path, type: 'blob', size: 5 }));
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('/git/trees/')) return Response.json({ tree });
    asked.push(url);
    return new Response('x = 1');
  });
  const got = await fromGitHub('owner/name', new AbortController().signal, () => {});
  expect(got.files).toHaveLength(400);
  expect(asked.filter((u) => u.includes('/src/'))).toHaveLength(50);
  expect(got.note).toContain('400 of its 440');
});
test('when most of a project is in a language we can’t read, it says so', async () => {
  let truncated = false,
    paths: string[] = [];
  vi.stubGlobal('fetch', async (url: string) =>
    url.includes('/git/trees/')
      ? Response.json({ truncated, tree: paths.map((path) => ({ path, type: 'blob', size: 5 })) })
      : new Response('x = 1'),
  );
  const look = () => fromGitHub('owner/name', new AbortController().signal, () => {});
  paths = ['main.go', 'a/b.go', 'vendor/x.go', 'tool.py', '.github/workflows/ci.yml'];
  expect((await look()).mostly).toBe('Go');
  paths = ['main.go', 'a.py', 'b.ts'];
  expect((await look()).mostly).toBeUndefined();
  truncated = true;
  // It once said "only 400 of its 3 code files".
  expect((await look()).note).toBe('It has so many files that GitHub only told us about some of them.');
});
