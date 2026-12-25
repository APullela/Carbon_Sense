// npm run helper -- ../my-project      Opens CarbonSense on this computer for one of your folders.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
// npm run helper -- run --for 3h -- npm test      Waits for clean hours, then runs a command.
// npm run helper -- once -- npm test              Runs a command only if it hasn't passed on these files yet.
process.env.CARBONSENSE_FROM = 'npm';
const first = process.argv[2] ?? '',
  ours = /^--(no-open|rebuild|build-only)$/;
if (/^(run|once|help|-h)$/.test(first) || (first.startsWith('--') && !ours.test(first))) {
  process.chdir(process.env.INIT_CWD ?? process.cwd());
  const { main } = await import('../packages/helper/src/main.ts');
  process.exit(await main(process.argv.slice(2)));
}
const root = fileURLToPath(new URL('..', import.meta.url)),
  site = join(root, 'packages/helper/site'),
  args = process.argv.slice(2),
  again = args.includes('--rebuild'),
  typed = args.find((a) => !a.startsWith('--'));
// Without a folder it opens our sample project, wherever this was typed.
const folder = typed
  ? resolve(process.env.INIT_CWD ?? process.cwd(), typed.replace(/^~(?=\/|$)/, homedir()))
  : join(root, 'sample/lemonade');
if (!existsSync(folder) || !statSync(folder).isDirectory()) {
  console.log(`There is no folder at ${folder}`);
  process.exit(1);
}
if (again || !existsSync(join(site, 'scan.html'))) {
  console.log('Building the page. This happens once and takes about a minute.');
  const go = (c, a, env = {}) => {
    const r = spawnSync(c, a, {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...env },
      encoding: 'utf8',
      // On Windows npm is a script, and only a shell starts those.
      shell: process.platform === 'win32',
    });
    if (r.status !== 0) {
      console.log((r.stdout ?? '').slice(-3000), (r.stderr ?? r.error?.message ?? '').slice(-3000));
      process.exit(1);
    }
  };
  go('node', ['tools/prepare.mjs']);
  go('npm', ['run', 'build', '-w', '@cs/web'], { CS_HELPER: '1' });
  const made = ['.next-helper', 'out']
    .map((d) => join(root, 'apps/web', d))
    .find((d) => existsSync(join(d, 'scan.html')));
  if (!made) {
    console.log('The page didn’t build.');
    process.exit(1);
  }
  rmSync(site, { recursive: true, force: true });
  cpSync(made, site, { recursive: true });
}
if (args.includes('--build-only')) process.exit(0);
process.chdir(folder);
const { main } = await import('../packages/helper/src/main.ts');
process.exitCode = await main(args.includes('--no-open') ? ['--no-open'] : []);
