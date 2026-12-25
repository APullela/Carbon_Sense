import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fingerprint, readOnce } from './once.ts';
let dir = '';
const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, stdio: 'pipe', encoding: 'utf8' });
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'once-test-'));
  git('init', '-q');
  writeFileSync(join(dir, 'a.txt'), 'one');
  writeFileSync(join(dir, '.gitignore'), 'build\n');
  git('add', '-A');
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));
describe('once', () => {
  it('gives the same number until something changes', async () => {
    const f = () => fingerprint(dir, 'npm test'),
      a = await f();
    expect(await f()).toBe(a);
    mkdirSync(join(dir, 'build'));
    writeFileSync(join(dir, 'build', 'x'), 'made by a build');
    expect(await f()).toBe(a);
    writeFileSync(join(dir, 'a.txt'), 'two');
    const b = await f();
    expect(b).not.toBe(a);
    writeFileSync(join(dir, 'a.txt'), 'one');
    expect(await f()).toBe(a);
    writeFileSync(join(dir, 'new.txt'), 'not added yet');
    expect(await f()).not.toBe(a);
    expect(await fingerprint(dir, 'npm run lint')).not.toBe(b);
  });
  it('sees a change of the same length, made in the same second', async () => {
    const a = await fingerprint(dir, 'npm test'),
      wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    // Git keeps whole seconds, so start at the beginning of one and look during the next.
    await wait(1000 - (Date.now() % 1000));
    writeFileSync(join(dir, 'a.txt'), 'one');
    git('add', '-A');
    writeFileSync(join(dir, 'a.txt'), 'two');
    await wait(1000);
    expect(await fingerprint(dir, 'npm test')).not.toBe(a);
  });
  it('leaves the project’s own list of changes alone', async () => {
    writeFileSync(join(dir, 'new.txt'), 'x');
    const before = git('status', '--porcelain');
    await fingerprint(dir, 'npm test');
    expect(git('status', '--porcelain')).toBe(before);
  });
  it('reads what was typed', () => {
    expect(readOnce(['--fresh', '12h', '--', 'npm', 'test'])).toMatchObject({
      command: 'npm test',
      fresh: 12 * 3600e3,
      again: false,
    });
    expect(readOnce(['--again', '--', 'npm', 'test'])).toMatchObject({ again: true });
    for (const bad of [[], ['npm', 'test'], ['--fresh', 'soon', '--', 'npm', 'test'], ['--', 'sudo', 'rm', 'x']])
      expect(readOnce(bad), bad.join(' ')).toHaveProperty('error');
  });
  it('doesn’t take what sends something out', () => {
    for (const bad of ['git push', 'npm publish', 'npm run deploy', 'make release'])
      expect(readOnce(['--', ...bad.split(' ')]), bad).toHaveProperty('error');
    for (const good of ['npm test', 'npm test -- upload.test.ts', 'npm run check', 'pytest tests/test_release.py'])
      expect(readOnce(['--', ...good.split(' ')]), good).toHaveProperty('command');
  });
  it('finds the folder the same way as “run” does, and says when it can’t', () => {
    const go = (...a: string[]) => readOnce([...a, '--', 'npm', 'test']);
    expect(go('--in', dir)).toMatchObject({ folder: dir });
    expect(go(`--in=${dir}`, '--fresh=2d')).toMatchObject({ folder: dir, fresh: 2 * 864e5 });
    expect(go('--in', '~')).toMatchObject({ folder: homedir() });
    expect(go('--in', join(dir, 'a.txt'))).toMatchObject({ error: `There is no folder at ${join(dir, 'a.txt')}` });
    expect(go('--in')).toHaveProperty('error');
  });
});
