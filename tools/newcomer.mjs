// Does everything a newcomer would do in a fresh copy, on any computer: node tools/newcomer.mjs
// GitHub runs it on Windows, and on a Mac when started by hand, in a folder with a space in its name. It needs `npm install` first.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)),
  helper = join(root, 'tools/helper.mjs'),
  // A project of its own, with a space and a letter that isn't English in its name.
  mine = mkdtempSync(join(tmpdir(), 'my café '));
let bad = 0;
const say = (ok, what, more = '') => {
    if (!ok) bad++;
    console.log(`${ok ? 'ok ' : 'NO '} ${what}${ok ? '' : `\n${more}`}`);
  },
  run = (args, cwd = root) => {
    const r = spawnSync(process.execPath, args, {
      cwd,
      encoding: 'utf8',
      timeout: 400_000,
      env: { ...process.env, INIT_CWD: mine },
    });
    return { code: r.status, text: `${r.stdout ?? ''}${r.stderr ?? ''}${r.error?.message ?? ''}` };
  },
  git = (...a) => spawnSync('git', a, { cwd: mine, encoding: 'utf8' });
writeFileSync(join(mine, 'check.js'), "console.log('checked ' + process.argv[2]);\n");
git('init', '-q');

let r = run([join(root, 'tools/prepare.mjs')]);
say(r.code === 0, 'the site gets its pieces', r.text);

r = run([helper, 'once', '--', 'node', 'check.js', 'two words']);
say(r.code === 0 && r.text.includes('checked two words'), 'a command runs, and two words stay together', r.text);
r = run([helper, 'once', '--', 'node', 'check.js', 'two words']);
say(r.code === 0 && r.text.includes('Skipped') && !r.text.includes('checked'), 'the same again is skipped', r.text);
writeFileSync(join(mine, 'new.txt'), 'x');
r = run([helper, 'once', '--', 'node', 'check.js', 'two words']);
say(r.text.includes('checked two words'), 'after a change it runs again', r.text);
r = run([helper, 'once', '--', 'node', '-e', 'process.exit(3)']);
say(r.code === 3, 'a command that fails hands on its number', `${r.code} ${r.text}`);

r = run([helper, '--build-only']);
say(r.code === 0, 'the helper builds its page', r.text);
const c = spawn(process.execPath, [helper, mine, '--no-open'], { cwd: root });
let text = '';
for (const s of [c.stdout, c.stderr]) s.on('data', (d) => (text += d));
for (let i = 0; i < 100 && !/http:\/\/\S+/.test(text) && c.exitCode === null; i++)
  await new Promise((ok) => setTimeout(ok, 300));
const at = /http:\/\/\S+/.exec(text)?.[0] ?? '',
  page = at ? await fetch(at).catch((e) => ({ status: String(e), text: async () => '' })) : null;
say(page?.status === 200 && (await page.text()).includes('CarbonSense'), 'the helper opens for a folder', text);
c.kill();
console.log(bad ? `${bad} didn’t work.` : 'Everything a newcomer does works here.');
process.exit(bad ? 1 : 0);
