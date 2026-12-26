import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { byRules, checkAnswer, jobsOf, place, scriptOf, sends, type Edit } from './place.ts';
const FILE = `name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      # get the files
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0

      # then node
      - uses: actions/setup-node@v6
      - name: Tests
        run: |
          npm ci
          npm test
      - if: always()
        run: npm run report
      - name: Mac only
        if: \${{ runner.os == 'macOS' }}
        run: make check
  ship:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: npm publish
`;
const apply = (text: string, edits: Edit[]) => {
  const l = text.split('\n');
  for (const e of [...edits].sort((a, b) => b.line - a.line || b.remove - a.remove))
    l.splice(e.line - 1, e.remove, ...e.add);
  return l.join('\n');
};
type Flow = { jobs: Record<string, { permissions?: object; steps: Record<string, string>[] }> };
describe('placing the gate', () => {
  it('puts it after the files and in front of everything else', () => {
    const r = place(FILE, ['test']),
      y = parse(apply(FILE, r.edits)) as Flow,
      s = y.jobs.test!.steps;
    expect(r.placed).toEqual(['test']);
    expect(s[1]).toMatchObject({ id: 'gate' });
    expect(s[0]).toEqual({ uses: 'actions/checkout@v6', with: { 'fetch-depth': 0 } });
    for (const x of s.slice(2)) expect(x.if).toContain("steps.gate.outputs.needed == 'true'");
    expect(s[3]!.run).toBe('npm ci\nnpm test\n');
    expect(s[4]!.if).toBe("steps.gate.outputs.needed == 'true' && (always())");
    expect(s[5]!.if).toBe("steps.gate.outputs.needed == 'true' && (runner.os == 'macOS')");
  });
  it('changes nothing else in the file', () => {
    const after = parse(apply(FILE, place(FILE, ['test']).edits)) as Flow,
      before = parse(FILE) as Flow;
    expect(after.jobs.ship).toEqual(before.jobs.ship);
    const bare = after.jobs.test!.steps.filter((s) => s.id !== 'gate').map(({ if: _, ...s }) => s);
    expect(bare).toEqual(before.jobs.test!.steps.map(({ if: _, ...s }) => s));
  });
  it('asks for the right to read earlier runs only in a private project', () => {
    const p = (o: boolean) => (parse(apply(FILE, place(FILE, ['test'], o).edits)) as Flow).jobs.test!.permissions;
    expect(p(true)).toBeUndefined();
    expect(p(false)).toEqual({ contents: 'read', actions: 'read' });
  });
  it('leaves alone what it can’t change safely', () => {
    const one = (steps: string) => place(`on: push\njobs:\n  a:\n    steps:\n${steps}`, ['a']).left[0]?.why;
    expect(one('      - run: npm test\n')).toMatch(/never gets/);
    expect(one('      - uses: actions/checkout@v6\n')).toMatch(/Nothing happens/);
    expect(one('      - uses: actions/checkout@v6\n      - {run: npm test}\n')).toMatch(/can’t change/);
    expect(one('      - uses: actions/checkout@v6\n      - run: x\n        if: |\n          a\n          b\n')).toMatch(
      /several lines/,
    );
    expect(one('      - uses: actions/checkout@v6\n        with: {repository: a/b}\n      - run: x\n')).toMatch(
      /another project/,
    );
    expect(
      one('      - uses: actions/checkout@v6\n      - uses: APullela/Carbon_Sense/gate@main\n      - run: x\n'),
    ).toMatch(/already has/);
    expect(place('on: push\njobs:\n  a:\n    uses: ./.github/workflows/b.yml\n', ['a']).left[0]!.why).toMatch(
      /another file/,
    );
    expect(() => place('a: [', ['a'])).toThrow(/YAML/);
  });
});
describe('who may be skipped', () => {
  const [test, ship] = jobsOf(FILE) as [ReturnType<typeof jobsOf>[0], ReturnType<typeof jobsOf>[0]];
  it('rules only say yes when they know every part', () => {
    expect(byRules(test)).toMatchObject({ verdict: 'not-sure', quote: 'npm run report' });
    const only = (run: string) => byRules({ id: 'a', name: 'a', steps: [{ name: '', uses: '', run }] }).verdict;
    for (const r of [
      'npm ci\nnpm test',
      'pip install -r a.txt && pytest -q',
      'cargo test',
      './gradlew check',
      './gradlew clean build --no-daemon',
      'gradlew.bat :app:test -x lint',
      'mvn -B clean verify',
      './mvnw -B -ntp -pl app -am -DargLine=-Dx=1 test',
      'make lint test',
      '# First the tests\nyarn --frozen-lockfile\nyarn workspace web lint',
      'pnpm --filter web test:unit',
      'cargo build --release',
      'set -euo pipefail\nmkdir -p out\njavac -d out src/*.java',
      'java -version\nuv run pytest -x -v',
      'cd ./backend/\nnpm ci\nnpm run lint',
      'python -m py_compile main.py',
      'python -m ruff check .\nblack --check .',
      'npm ci\nnpx prisma generate\nnpm test',
      'pnpm format:check',
      'flutter pub get\nflutter analyze',
      'composer install\nvendor/bin/phpunit',
      'dotnet restore\ndotnet test --no-restore',
    ])
      expect(only(r), r).toBe('only-checks');
    for (const r of [
      './run.sh',
      'npm ci',
      'npm test | mail x',
      'npx something',
      'cd backend',
      'cd x && ./go',
      // Known at the start, and then something else.
      'pnpm release',
      'yarn ship',
      'npm run build-and-deploy',
      'npm run build:release',
      'make test upload',
      'mvn -B verify site',
      './gradlew build uploadArchives',
      './gradlew --stop',
      'mvn',
      'java -version',
      'javac A.java > log.txt',
    ])
      expect(only(r), r).toBe('not-sure');
    expect(byRules(ship)).toMatchObject({ verdict: 'does-more', quote: 'npm publish' });
    // Lines with Maven and Gradle were once called safe, because the line begins like a test.
    for (const r of [
      'mvn test deploy',
      'npm test && npx semantic-release',
      './gradlew build publish',
      './gradlew :lib:publishToMavenLocal',
      'ssh me@host ./run',
      'scp a.jar me@host:/srv',
    ])
      expect(only(r), r).toBe('does-more');
    expect(byRules({ id: 'a', name: 'a', steps: [] }).because).toBe('Its steps live in another file.');
    expect(sends({ id: 'a', name: 'a', steps: [{ name: '', uses: 'appleboy/scp-action@v1', run: '' }] })).toBe(
      'appleboy/scp-action@v1',
    );
    expect(byRules({ id: 'a', name: 'a', steps: [{ name: '', uses: 'some/thing@v1', run: '' }] }).verdict).toBe(
      'not-sure',
    );
  });
  it('doesn’t trust a test of a running website', () => {
    const job = (run: string) => byRules({ id: 'a', name: 'a', steps: [{ name: '', uses: '', run }] }).verdict;
    expect(job('npm ci\nnpx playwright test --config playwright.live.config.ts')).toBe('not-sure');
    expect(job('npm run test:smoke')).toBe('not-sure');
    expect(job('tox -e fuzz')).toBe('not-sure');
    expect(job('npm run test:fuzz')).toBe('not-sure');
    expect(job('tox -e py313')).toBe('only-checks');
    expect(job('npm test')).toBe('only-checks');
  });
  it('doesn’t trust a test that is handed a secret, because it may ask another website', () => {
    const file = (top: string, job: string, step: string) =>
        `on: push\n${top}jobs:\n  a:\n${job}    steps:\n      - uses: actions/checkout@v6\n      - run: pytest\n${step}`,
      say = (f: string) => byRules(jobsOf(f)[0]!);
    for (const f of [
      file('env:\n  KEY: ${{ secrets.AI_KEY }}\n', '', ''),
      file('', '    env:\n      KEY: ${{ secrets.AI_KEY }}\n', ''),
      file('', '', '        env:\n          KEY: ${{ secrets.AI_KEY }}\n'),
    ])
      expect(say(f)).toMatchObject({ verdict: 'not-sure', quote: 'secrets.AI_KEY' });
    expect(say(file('', '', '        env:\n          T: ${{ secrets.GITHUB_TOKEN }}\n')).verdict).toBe('only-checks');
    expect(say(file('', '', '')).verdict).toBe('only-checks');
  });
  it('sees things that leave the computer', () => {
    const run = (r: string) => sends({ id: 'a', name: 'a', steps: [{ name: '', uses: '', run: r }] });
    for (const r of [
      'git push origin main',
      'docker push x',
      'gh release create v1',
      'curl -X POST https://x',
      'kubectl apply -f a',
    ])
      expect(run(r), r).not.toBe('');
    for (const r of ['npm test', 'curl -sSf https://sh.rustup.rs | sh', 'make check', 'git diff --exit-code'])
      expect(run(r), r).toBe('');
  });
  it('never lets an AI overrule the list of things that send', () => {
    const a = checkAnswer(FILE, jobsOf(FILE), [
      { job: 'test', verdict: 'only-checks', because: 'Tests.', quote: 'npm test' },
      { job: 'ship', verdict: 'only-checks', because: 'Harmless.', quote: 'npm publish' },
    ]);
    expect(a.map((x) => x.verdict)).toEqual(['only-checks', 'does-more']);
  });
  it('drops an answer that quotes words the file doesn’t have, or that is missing or given twice', () => {
    const j = jobsOf(FILE).slice(0, 1),
      v = { job: 'test', verdict: 'only-checks' as const, because: 'x', quote: 'pytest -q' };
    expect(checkAnswer(FILE, j, [v])[0]!.verdict).toBe('not-sure');
    expect(checkAnswer(FILE, j, [])[0]!.verdict).toBe('not-sure');
    const ok = { ...v, quote: 'npm test' };
    expect(checkAnswer(FILE, j, [ok, ok])[0]!.verdict).toBe('not-sure');
    expect(checkAnswer(FILE, j, [ok])[0]!.verdict).toBe('only-checks');
  });
});
describe('lines that are borrowed', () => {
  const steps = (a: string, b: string) =>
    `jobs:\n  one:\n    runs-on: x\n    steps:${a}\n      - ${b}uses: actions/checkout@v6\n      - run: npm test\n  two:\n    runs-on: x\n    steps: `;
  it('are left alone', () => {
    // A change here would also change the job that borrows them.
    expect(place(`${steps(' &all', '')}*all\n`, ['one']).placed).toEqual([]);
    // A name for one step moves its first line. A real project writes it this way, and the gate once landed in the wrong column.
    expect(place(`${steps('', '&get\n        ')}[]\n`, ['one']).placed).toEqual([]);
  });
});
describe('a job that makes something for another job', () => {
  const two = (made: string, after: string) => `jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - run: npm test
${made}  after:
    runs-on: ubuntu-latest
${after}    steps:
      - uses: actions/checkout@v6
      - run: npm test
`;
  const up = '      - uses: actions/upload-artifact@v5\n',
    left = (s: string) => place(s, ['build']).left.map((l) => l.why);
  it('gets no gate', () => {
    expect(left(two(up, '    needs: build\n'))[0]).toContain('uses what this one makes');
    expect(left(two(up, '    needs: [build]\n'))).toHaveLength(1);
    expect(
      left(two(up, '').replace(/npm test\n$/, 'npm test\n      - uses: actions/download-artifact@v5\n')),
    ).toHaveLength(1);
    expect(left(two('', "    if: needs.build.outputs.go == '1'\n"))).toHaveLength(1);
  });
  it('gets one when nobody uses it', () => {
    expect(place(two(up, ''), ['build']).placed).toEqual(['build']);
    expect(place(two('', '    needs: build\n'), ['build']).placed).toEqual(['build']);
  });
});
describe('what a short command stands for', () => {
  const pkg = '{"scripts":{"css":"sass a.scss","test":"vitest","empty":" "}}';
  it('finds it in package.json', () => {
    expect(scriptOf('npm run css', pkg)).toEqual({ name: 'css', does: 'sass a.scss' });
    expect(scriptOf('yarn css --watch', pkg)?.does).toBe('sass a.scss');
    expect(scriptOf('npm test', pkg)?.does).toBe('vitest');
  });
  it('says nothing when it can’t know', () => {
    for (const [line, text] of [
      ['npm run nothing', pkg],
      ['npm run empty', pkg],
      ['./run.sh css', pkg],
      ['npm run css', 'not json'],
      ['npm run css', ''],
      ['npm run constructor', pkg],
    ] as const)
      expect(scriptOf(line, text)).toBeNull();
  });
});
