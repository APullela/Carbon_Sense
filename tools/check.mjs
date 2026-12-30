// npm run check: every test. Parts that don't depend on each other run side by side.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)),
  t0 = Date.now();
const run = (name, cmd, args, env = {}) =>
  new Promise((done) => {
    const t = Date.now(),
      c = spawn(cmd, args, { cwd: root, env: { ...process.env, FORCE_COLOR: '0', CS_CHECK: '1', ...env } });
    let out = '';
    c.stdout.on('data', (d) => {
      out += d;
    });
    c.stderr.on('data', (d) => {
      out += d;
    });
    c.on('close', (code) => {
      const s = ((Date.now() - t) / 1000).toFixed(0),
        sum =
          out
            .match(/^\s+(Tests\s.*|\d+ (passed|failed|skipped).*)$/gm)
            ?.map((x) => x.trim())
            .join(', ') ?? '';
      console.log(`${code ? 'FAILED' : 'ok'}  ${name}, ${s} s  ${sum}`);
      // Which tests to look at first when the check gets slow.
      const slow = [...out.matchAll(/^\s+(?:ok|✓)\s+\d+ (.*) \((?:([\d.]+)m|([\d.]+)s)\)$/gm)]
        .map((m) => [m[2] ? m[2] * 60 : +m[3], m[1]])
        .sort((a, b) => b[0] - a[0]);
      if (slow.length > 20) for (const [n, what] of slow.slice(0, 5)) console.log(`      ${n.toFixed(0)} s  ${what}`);
      if (code) console.log(out.slice(-6000));
      done(!code);
    });
  });
const stop = () => {
  console.log('\nNot ready to push. The first FAILED above says why.');
  process.exit(1);
};
if (
  !(await run('sample and scanner score', 'node', ['tools/prepare.mjs'])) ||
  !(await run('scanner score', 'node', ['tools/score.mjs']))
)
  stop();
const first = await Promise.all([
  run('types, site', 'npx', ['tsc', '-p', 'apps/web', '--noEmit']),
  run('types, packages', 'npx', ['tsc', '-p', '.']),
  run('unit tests', 'npx', ['vitest', 'run']),
  run('the gate without AI never skips too much', 'node', ['tools/ai.mjs', '--strict']),
  run('building the helper’s pages', 'node', ['tools/helper.mjs', '--rebuild', '--build-only']).then(
    (ok) => ok && run('building the site', 'npm', ['run', 'build', '-w', '@cs/web']),
  ),
]); // The helper's pages go first, because both builds use the same work folder and the browser tests need the site
if (first.includes(false)) stop();
// Six windows at once can make a test late on a busy or slow computer. What failed gets one more chance, one at a time, and both lines stay in the list above.
if (
  !(await run('browser tests', 'npx', ['playwright', 'test'])) &&
  !(await run('the ones that failed, by themselves', 'npx', ['playwright', 'test', '--last-failed', '--workers=1']))
)
  stop();
if (!(await run('opening time, by itself', 'npx', ['playwright', 'test', 'opening', '--workers=1'], { CS_ALONE: '1' })))
  stop();
console.log(`\nEverything passed in ${((Date.now() - t0) / 1000).toFixed(0)} seconds.`);
