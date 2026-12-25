import { isMap, isScalar, isSeq, LineCounter, parseDocument, type YAMLMap } from 'yaml';
import type { Fix, RuleId } from './types.ts';
export type RawLine = { rule: RuleId; line: number; sure: 'high' | 'medium'; fix: Fix | null };
const INSTALL =
    /\b(npm (?:ci|install|i)|yarn(?: install)?|pnpm (?:i|install)|pip3? install|poetry install|bundle install)\b(.*)/g,
  /** Maven and Gradle bring in the packages by themselves, before they do anything else. Asking for the version doesn't. */
  JAVA =
    /(?:^|[\s;&|])(?:\.\/)?(mvnw?|gradlew?)(?:\.cmd|\.bat)?[ \t]+(?!(?:-v|--version|-version|wrapper|--stop)\b)[\w:-]/m,
  /** Which file remembers the exact packages. Without one there is nothing to tell an old package store from a new one. */
  LOCKS: Record<string, RegExp> = {
    npm: /(^|\/)(package-lock|npm-shrinkwrap)\.json$/,
    yarn: /(^|\/)yarn\.lock$/,
    pnpm: /(^|\/)pnpm-lock\.yaml$/,
    poetry: /(^|\/)poetry\.lock$/,
    bundle: /(^|\/)Gemfile\.lock$/,
  },
  /** These commands stop with an error when there is no lock file, so the project has one. */
  SURE = /\bnpm ci\b|--frozen-lockfile|--immutable/,
  /** Work that is worth stopping or skipping. */
  HEAVY = /\b(test|tests|build|lint|check|pytest|tox|nox|make|cargo|gradle|mvn|cmake|coverage|bench\w*|e2e)\b/i,
  /** A run that sends something away has to finish. */
  SENDS =
    /\bgit push\b|\b(npm|yarn|pnpm|cargo|poetry) publish\b|\bgh (release|pr|issue)\b|\bdocker push\b|\btwine upload\b/;
type Defaults = { run?: { 'working-directory'?: unknown } | null } | null;
type Step = { uses?: unknown; run?: unknown; with?: Record<string, unknown>; 'working-directory'?: unknown };
type Trigger = {
  types?: unknown;
  paths?: unknown;
  'paths-ignore'?: unknown;
  tags?: unknown;
  branches?: unknown;
} | null;
type Flow = {
  name?: string;
  on?: unknown;
  concurrency?: unknown;
  defaults?: Defaults;
  jobs?: Record<string, { steps?: Step[]; concurrency?: unknown; if?: unknown; defaults?: Defaults }>;
};
/**
 * The folder an install happens in, seen from the top of the project: `''` is the top, and nothing means we can't tell. The step that keeps
 * packages always looks from the top, and stops the whole check when the file it was told about isn't there.
 */
function folderOf(step: Step | undefined, job: Defaults | undefined, flow: Defaults | undefined, word: string) {
  const dir = step?.['working-directory'] ?? job?.run?.['working-directory'] ?? flow?.run?.['working-directory'] ?? '',
    before = String(step?.run ?? '').split(word)[0]!,
    parts: string[] = [];
  for (const d of [dir, ...[...before.matchAll(/(?:^|[\s;&|(])(?:cd|pushd)\s+(\S+)/g)].map((m) => m[1]!)]) {
    if (typeof d !== 'string' || /[$~*]|^\//.test(d)) return null;
    for (const p of d.replace(/["';)&]/g, '').split('/'))
      if (p === '..') {
        if (!parts.pop()) return null;
      } else if (p && p !== '.') parts.push(p);
  }
  return parts.join('/');
}
/** The command in a step that brings in the project's packages, and what it's called. A tool installed by itself doesn't count. */
function install(run: string) {
  for (const m of run.replace(/\\\n/g, ' ').matchAll(INSTALL)) {
    const [, word, rest] = m as unknown as [string, string, string],
      kind = /^pip/.test(word) ? 'pip' : word.split(' ')[0]!,
      end = rest.split(/&&|\|\||[;|]/)[0]!;
    if (/\s(-g|--global)\b/.test(end) || (word === 'yarn' && /^\s+[a-z]/i.test(end))) continue;
    if (kind === 'pip') {
      const file = /\s(?:-r|--requirement)[\s=]*([\w./-]+)/.exec(end)?.[1];
      if (file) return { kind, word, sure: true, file };
      continue;
    }
    // `npm install something` adds one tool.
    if (/^(npm|pnpm)$/.test(kind) && /^\s+[^-\s#]/.test(end)) continue;
    return { kind, word, sure: SURE.test(`${word}${end}`), file: null };
  }
  const java = JAVA.exec(run.replace(/^\s*#.*$/gm, ''))?.[1];
  // Their own files name the packages, so no lock file is needed.
  if (java) return { kind: java[0] === 'm' ? 'maven' : 'gradle', word: java, sure: true, file: null };
  return null;
}
/**
 * GitHub Actions files. `size` is how many files the project has: a path filter isn't worth it in a small one. `locks` are the paths of its
 * lock files, when we know them.
 */
export function readActions(text: string, path: string, size: number, locks?: string[]): RawLine[] {
  const count = new LineCounter(),
    doc = parseDocument(text, { lineCounter: count });
  if (doc.errors.length) throw new Error('It isn’t valid YAML');
  const y = doc.toJS() as Flow | null;
  if (!y || typeof y !== 'object' || !y.jobs || typeof y.jobs !== 'object') return [];
  const lines = text.split('\n'),
    out: RawLine[] = [],
    on = y.on ?? (y as Record<string, unknown>)['true'],
    events = typeof on === 'string' ? [on] : Array.isArray(on) ? (on as string[]) : Object.keys((on as object) ?? {}),
    conf = on && typeof on === 'object' && !Array.isArray(on) ? (on as Record<string, Trigger>) : {},
    times = [conf.schedule as unknown].flat().map((s) => String((s as { cron?: unknown } | null)?.cron ?? '')),
    at = (re: RegExp) =>
      Math.max(
        0,
        lines.findIndex((l) => re.test(l)),
      ) + 1,
    /** Where a key of a YAML map stands. */
    place = (m: YAMLMap, key: string) => {
      const k = m.items.find((i) => isScalar(i.key) && i.key.value === key)?.key;
      return isScalar(k) && k.range ? count.linePos(k.range[0]) : null;
    },
    release =
      /release|deploy|publish|pages/i.test(`${y.name ?? ''} ${path} ${Object.keys(y.jobs).join(' ')}`) ||
      events.includes('release') ||
      !!conf.push?.tags,
    // GitHub throws away what nobody used for 7 days, so a weekly run would find nothing.
    rare =
      events.includes('schedule') &&
      events.every((e) => e === 'schedule' || e === 'workflow_dispatch') &&
      times.length > 0 &&
      times.every((t) => /^\d+\s+\d+\s+(\S+\s+\S+\s+\w+|\d+\s+\S+\s+\S+)$/.test(t.trim())),
    tree = doc.get('jobs', true),
    runs: string[] = [],
    uses: string[] = [];
  if (!isMap(tree)) return [];
  for (const { key, value } of tree.items) {
    const job: { steps?: Step[]; defaults?: Defaults } | undefined = y.jobs[String(isScalar(key) ? key.value : key)],
      nodes = isMap(value) ? value.get('steps', true) : null;
    if (!Array.isArray(job?.steps) || !isSeq(nodes)) continue;
    const steps: { run: string; uses: string; with: Record<string, unknown>; node: unknown }[] = job.steps.map(
      (s, i) => ({
        run: typeof s?.run === 'string' ? s.run : '',
        uses: typeof s?.uses === 'string' ? s.uses : '',
        with: s?.with && typeof s.with === 'object' ? s.with : {},
        node: nodes.items[i],
      }),
    );
    runs.push(...steps.map((s) => s.run));
    uses.push(...steps.map((s) => s.uses));
    const n = steps.findIndex((s) => install(s.run));
    // A run that publishes shouldn't use kept packages, so nobody can slip a bad one in.
    if (n < 0 || release || rare) continue;
    if (
      steps.some(
        (s) =>
          /cache|setup-uv|setup-gradle|gradle-build-action/i.test(s.uses) ||
          s.with.cache ||
          s.with['enable-cache'] ||
          s.with['bundler-cache'] ||
          s.with['package-manager-cache'] === false,
      )
    )
      continue;
    const bad = steps[n]!,
      { kind, word, sure, file } = install(bad.run)!,
      java = kind === 'maven' || kind === 'gradle',
      own = (locks ?? []).filter((p) => LOCKS[kind]?.test(p));
    if (!sure && !own.length) continue;
    const from = (isMap(bad.node) && place(bad.node, 'run')?.line) || 1,
      line = Math.max(from, lines.findIndex((l, i) => i >= from - 1 && l.includes(word)) + 1),
      ready = steps
        .slice(0, n)
        .findLastIndex((s) =>
          (kind === 'pip' || kind === 'poetry'
            ? /^actions\/setup-python@/
            : java
              ? /^actions\/setup-java@(?!v1\b)/
              : /^actions\/setup-node@/
          ).test(s.uses),
        ),
      setup = steps[ready]?.node,
      folder = folderOf(job.steps[n], job.defaults, y.defaults, word),
      near = own.find((p) => p.slice(0, Math.max(0, p.lastIndexOf('/'))) === folder),
      // The setup step looks in the top folder by itself. Anywhere else it has to be told.
      where =
        kind === 'pip'
          ? folder === null || file!.includes('..')
            ? null
            : `${folder && `${folder}/`}${file!.replace(/^\.\//, '')}`
          : near?.includes('/')
            ? near
            : !own.length && folder && !java
              ? null
              : !own.length || own.some((p) => !p.includes('/'))
                ? ''
                : own.length === 1
                  ? own[0]!
                  : null,
      before = steps.slice(0, Math.max(0, ready)),
      // pnpm has to be there before its store can be found, and Java's setup stops when the project's files aren't there yet.
      able =
        kind === 'pnpm'
          ? before.some((s) => /^pnpm\/action-setup@/.test(s.uses))
          : !java || before.some((s) => /^actions\/checkout@/.test(s.uses));
    let fix: Fix | null = null;
    if (isMap(setup) && where !== null && able && kind !== 'bundle') {
      const add = [`cache: ${kind}`, ...(where ? [`cache-dependency-path: ${where}`] : [])],
        w = setup.get('with', true),
        first = isMap(w) && !w.flow && w.items[0]?.key,
        u = place(setup, 'uses')!,
        spot =
          isScalar(first) && first.range
            ? { ...count.linePos(first.range[0]), head: [] as string[] }
            : setup.has('with')
              ? null
              : { line: u.line + 1, col: u.col + 2, head: [`${' '.repeat(u.col - 1)}with:`] };
      if (spot)
        fix = {
          edits: [
            { line: spot.line, remove: 0, add: [...spot.head, ...add.map((a) => `${' '.repeat(spot.col - 1)}${a}`)] },
          ],
          changed: `Packages from ${kind} are kept between runs.`,
          careful: 'The first run after this is as slow as before, because it fills the store.',
        };
    }
    out.push({ rule: 'ci-no-cache', line, sure: 'high', fix });
  }
  // With `types`, a workflow can wait for a label or a closed request, and then a new push doesn't start it.
  const types = conf.pull_request?.types,
    asks = events.includes('pull_request') && (!types || [types].flat().includes('synchronize')),
    // Naming the branches means every change to them gets its own answer, so those runs should finish.
    named = Array.isArray(conf.push?.branches) || typeof conf.push?.branches === 'string',
    often = asks || (events.includes('push') && !named),
    all = runs.join('\n'),
    heavy = HEAVY.test(all) && !SENDS.test(all) && !release;
  if (
    often &&
    heavy &&
    !y.concurrency &&
    !Object.values(y.jobs).some((j) => j?.concurrency) &&
    !uses.some((u) => /cancel/i.test(u))
  )
    out.push({
      rule: 'ci-no-cancel',
      line: at(/^['"]?on['"]?:/),
      sure: 'medium',
      // Called by another workflow, all its copies would get one name, and stop each other.
      fix: events.includes('workflow_call')
        ? null
        : {
            edits: [
              {
                line: at(/^['"]?jobs['"]?:/),
                remove: 0,
                add: [
                  'concurrency:',
                  '  group: ${{ github.workflow }}-${{ github.ref }}',
                  '  cancel-in-progress: ${{ github.ref_name != github.event.repository.default_branch }}',
                  '',
                ],
              },
            ],
            changed: 'A new push stops the run before it. On the main branch, a run that has started still finishes.',
            careful: 'Leave this out if every run has to finish, such as a release.',
          },
    });
  if (
    often &&
    heavy &&
    size >= 30 &&
    // Jobs with a question of their own, such as a label, already don't run every time.
    !Object.values(y.jobs).every((j) => j?.if) &&
    !['push', 'pull_request'].some((e) => conf[e]?.paths || conf[e]?.['paths-ignore']) &&
    !uses.some((u) => /paths-filter|changed-files/i.test(u)) &&
    // It reads the texts too, so a new word in the README matters.
    !/\.mdx?\b|\bdocs?\/|markdown|spell|prettier (\S+ )?(-c|--check|--write)\b|\bformat:|style:/i.test(all) &&
    // It looks at what has changed by itself.
    !/git diff [^\n]*--name-(only|status)/.test(all)
  )
    out.push({ rule: 'ci-no-path-filter', line: at(/^['"]?on['"]?:/), sure: 'medium', fix: null });
  return out;
}
