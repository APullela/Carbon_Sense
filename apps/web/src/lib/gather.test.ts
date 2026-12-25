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
