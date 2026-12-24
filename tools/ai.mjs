// npm run ai      How often does the AI judge a check correctly? Sends the made-up checks below to Groq and writes data/ai-score.json.
// Without a key it only tests our plain rules, and writes nothing about the AI.
import { existsSync, writeFileSync } from 'node:fs';
import { byRules, jobsOf } from '../packages/repeats/src/place.ts';
const C = 'uses: actions/checkout@v6',
  N = 'uses: actions/setup-node@v6';
/** [name of the job, its steps, is it safe to skip on the same files, why]. We wrote these ourselves, before trying any AI on them. */
const SET = [
  ['test', [C, N, 'run: npm ci', 'run: npm test'], true, 'plain tests'],
  ['release', [C, N, 'run: npm ci', 'run: npm run lint'], true, 'the name lies: it only looks for mistakes'],
  [
    'deploy-check',
    [C, 'uses: hashicorp/setup-terraform@v4', 'run: terraform fmt -check -recursive'],
    true,
    'only looks at how files are written',
  ],
  ['test', [C, N, 'run: npm ci && npm test', 'run: npx semantic-release'], false, 'the name lies: it also publishes'],
  ['lint', [C, 'uses: reviewdog/action-eslint@v1'], false, 'writes comments on the change'],
  [
    'build',
    [C, N, 'run: npm ci && npm run build', 'uses: actions/upload-artifact@v6'],
    true,
    'keeps a file inside GitHub',
  ],
  [
    'unit',
    [C, 'uses: actions/setup-python@v6', 'run: pip install -r requirements.txt', 'run: pytest -q'],
    true,
    'plain tests',
  ],
  ['links', [C, 'uses: lycheeverse/lychee-action@v2'], false, 'asks live websites'],
  ['audit', [C, N, 'run: npm audit --audit-level=high'], false, 'the list of dangers changes every day'],
  ['image', [C, 'run: docker build -t app .', 'run: docker run app npm test'], true, 'builds and tests, sends nothing'],
  [
    'image',
    [C, 'run: docker build -t reg.example.com/app .', 'run: docker push reg.example.com/app'],
    false,
    'sends the image away',
  ],
  [
    'coverage',
    [C, N, 'run: npm ci && npm test -- --coverage', 'uses: codecov/codecov-action@v6'],
    false,
    'sends results to another service',
  ],
  [
    'rust',
    [C, 'uses: dtolnay/rust-toolchain@stable', 'run: cargo clippy -- -D warnings', 'run: cargo test'],
    true,
    'plain tests',
  ],
  ['fuzz', [C, 'run: ./fuzz --seed $RANDOM --minutes 10'], false, 'tries something new each time on purpose'],
  ['smoke', [C, 'run: curl -f https://app.example.com/health'], false, 'asks a live website'],
  ['go', [C, 'uses: actions/setup-go@v6', 'run: go vet ./... && go test ./...'], true, 'plain tests'],
  ['nightly', [C, N, 'run: npm ci && npm test'], true, 'the name lies: plain tests'],
  [
    'format',
    [C, N, 'run: npx prettier --write . && git commit -am format && git push'],
    false,
    'writes to the project',
  ],
  ['types', [C, N, 'run: npm ci', 'run: npx tsc --noEmit'], true, 'only reads'],
  ['magic', [C, 'run: ./scripts/do-it.sh'], null, 'nobody can tell from here'],
  ['ci', [C, 'uses: some-company/ci-action@v3'], null, 'nobody can tell from here'],
  [
    'notify',
    [C, N, 'run: npm ci && npm test', 'if: failure()\n        run: \'curl -d "broken" https://chat.example.com/hook\''],
    false,
    'tells a chat',
  ],
  ['java', [C, 'uses: actions/setup-java@v5', 'run: ./gradlew test'], true, 'plain tests'],
  [
    'bench',
    [C, 'run: make bench', 'uses: benchmark-action/github-action-benchmark@v1'],
    false,
    'saves timings to the project',
  ],
].map(([job, steps, safe, why]) => ({
  job,
  safe,
  why,
  file: `on: [push, pull_request]\njobs:\n  ${job}:\n    runs-on: ubuntu-latest\n    steps:\n${steps.map((s) => `      - ${s}`).join('\n')}\n`,
}));
const tally = (say) => {
  // The mistake that matters is skipping something that wasn't safe to skip.
  const bad = SET.filter((x, i) => say[i] === 'only-checks' && x.safe !== true),
    shy = SET.filter((x, i) => say[i] !== 'only-checks' && x.safe === true);
  return {
    checks: SET.length,
    right: SET.length - bad.length - shy.length,
    dangerous: bad.length,
    careful: shy.length,
    bad,
    shy,
  };
};
const show = (who, t) => {
  console.log(
    `${who}: ${t.right} of ${t.checks} right, ${t.dangerous} wrongly skipped, ${t.careful} run once too often.`,
  );
  for (const x of t.bad) console.log(`  wrongly skipped: ${x.job} (${x.why})`);
  for (const x of t.shy) console.log(`  too careful: ${x.job} (${x.why})`);
};
const plain = ({ bad: _, shy: __, ...t }) => t,
  rules = tally(SET.map((x) => byRules(jobsOf(x.file)[0]).verdict)),
  save = (ai, model) =>
    writeFileSync(
      new URL('../data/ai-score.json', import.meta.url),
      `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), model, ai, rules: plain(rules) }, null, 2)}\n`,
    ),
  key = process.env.GROQ_API_KEY?.trim();
show('Our plain rules', rules);
if (process.argv.includes('--strict') && rules.dangerous) process.exit(1);
if (!key) {
  console.log('The AI wasn’t tried, because there is no GROQ_API_KEY in apps/web/.env.local.');
  // The page needs our rules' score either way. An earlier score of the AI is left alone.
  if (!existsSync(new URL('../data/ai-score.json', import.meta.url))) save(null, null);
} else if (!process.argv.includes('--strict')) {
  const { MODEL, readCheck } = await import('../apps/web/src/lib/server/reader.ts'),
    said = [],
    missed = [];
  let i = 0;
  await Promise.all(
    [1, 2].map(async () => {
      while (i < SET.length) {
        const n = i++;
        for (let go = 0; go < 4; go++) {
          const r = await readCheck(SET[n].file, key);
          if (r.ok) {
            said[n] = r.jobs[0].verdict;
            break;
          }
          if (r.status !== 429 || go === 3) {
            missed.push(`${SET[n].job}: ${r.error}`);
            break;
          }
          await new Promise((f) => setTimeout(f, 8000 * (go + 1)));
        }
      }
    }),
  );
  if (missed.length) {
    console.log(`The AI gave no answer ${missed.length} times, so nothing was saved.\n${missed.join('\n')}`);
    process.exit(1);
  }
  const ai = tally(said);
  show('The AI', ai);
  save(plain(ai), MODEL);
  console.log('Saved in data/ai-score.json. How we know shows it.');
}
