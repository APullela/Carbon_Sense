/**
 * Puts the gate into somebody's check. Plain code does all the writing: an AI may say which jobs are safe to skip, but it never writes a
 * line of the file.
 */
import { isMap, isScalar, isSeq, LineCounter, parseDocument, type Node, type YAMLMap } from 'yaml';
export type Verdict = 'only-checks' | 'does-more' | 'not-sure';
export type Judged = {
  job: string;
  verdict: Verdict;
  /** One plain sentence. */
  because: string;
  /** The words in the file it rests on, or nothing. */
  quote: string;
  /** What the AI had said, when our code didn't accept it. */
  was?: { verdict: Verdict; quote: string };
};
export type Edit = { line: number; remove: number; add: string[] };
export type Job = {
  id: string;
  name: string;
  steps: { name: string; uses: string; run: string }[];
  /** The first secret it's handed, besides the one GitHub makes for every run. */
  secret?: string;
};
type Shape = {
  name?: unknown;
  needs?: unknown;
  uses?: unknown;
  steps?: { name?: unknown; uses?: unknown; run?: unknown; with?: Record<string, unknown> }[];
};
export const GATE_AT = 'APullela/Carbon_Sense/gate@main';
const OPEN = "steps.gate.outputs.needed == 'true'",
  text = (x: unknown) => (typeof x === 'string' ? x : ''),
  /** Things that leave the computer the check runs on. No answer from an AI can overrule this list. */
  SENDS =
    /\bgit\s+push\b|\b(npm|yarn|pnpm|cargo|poetry|uv|gem|dotnet nuget)\s+(publish|push)\b|\bgh\s+(release|pr|issue|workflow|api)\b|\bdocker\s+(push|login)\b|--push\b|\btwine\s+upload\b|\bcurl\b[^\n]*(-X|--request)\s*(POST|PUT|PATCH|DELETE)|\b(aws|gcloud|az|kubectl|helm|terraform|vercel|netlify|wrangler|flyctl|heroku|firebase)\s+\w|\b(ssh|scp|sftp|rsync)\s+\S|\b(mvnw?|gradlew?)\b[^\n]*[\s:](deploy|publish|release|jib)|\bsemantic-release\b|\bgh-pages\b/i,
  SENDS_ACTION =
    /deploy|release|publish|push|pages|slack|discord|notify|comment|label|stale|codecov|coveralls|sonar|create-pull-request|login|chromatic|percy|upload-sarif|attest|github-script|\/(ssh|scp|ftp|rsync)|telegram|send-?mail/i,
  KNOWN =
    /^(actions\/(checkout|setup-[\w-]+|cache|upload-artifact|download-artifact)|astral-sh\/(setup-uv|ruff-action)|pnpm\/action-setup|oven-sh\/setup-bun|dtolnay\/rust-toolchain|swatinem\/rust-cache|golangci\/golangci-lint-action|ruby\/setup-ruby|shivammathur\/setup-php|subosito\/flutter-action|denoland\/setup-deno|gradle\/actions\/[\w-]+)@/i,
  /** Commands that only read the files, or bring in packages. Without an AI, every command of a job has to be one of these. */
  READS =
    /^(cd|npm (ci|install|i|test|t|(run|run-script) (test|lint|build|check|typecheck|types?|unit|format:check|style:check|tsc)[\w:-]*)|(yarn|pnpm)( -\S+)*$|(yarn|pnpm) ((workspace|--filter|-C|--cwd) \S+ |-r )?(install|i|(run )?(test|lint|build|check|typecheck|types?|unit|format:check|jest|vitest|eslint|tsc)[\w:-]*)|(npx )?prisma (generate|validate)|npx (tsc|eslint|vitest|jest|next lint|prettier (--check|-c))|pip3? install|python3? -m (pip install|pytest|unittest|py_compile|compileall|venv|ruff|mypy|flake8|black --check|isort --check)|black --check|isort --check|pytest|tox|nox|ruff|mypy|flake8|uv (sync|run (pytest|ruff|mypy|flake8|black --check))|poetry (install|run (pytest|ruff|mypy|flake8))|cargo (test|clippy|build|check|fmt|nextest)|dotnet (restore|build|test)|flutter (pub get|analyze|test)|dart (pub get|analyze|test)|composer (install|validate)|(\.\/)?vendor\/bin\/(phpunit|phpstan|pint --test)|go (vet|test|build|mod (download|verify))|javac|npx playwright (install|test)|sudo apt-get (update|install)|rustup (show|component|target|toolchain)|set [-+][a-z]+( pipefail)?$|mkdir -p|chmod \+x (\.\/)?(gradlew|mvnw)$|echo|(node|npm|java|mvn|python3?|go|rustc|cargo) (-v|--?version)$|bundle (install|exec (rspec|rubocop|rake test)))\b/;

/** What these three may be told to do. One line can name several things, as in `mvn verify deploy`, so every word has to be one of these. */
const TASKS: Record<string, RegExp> = {
  mvn: /^(clean|validate|compile|test-compile|test|package|verify|install)$/,
  gradle: /^(:?[\w-]+:)*(clean|assemble|build|test|check|classes|testClasses|compileJava|compileTestJava|lint)$/,
  make: /^(all|build|check|clean|lint|test|tests|typecheck)$/,
};
/** Does this line only read the files, or bring in packages? */
function reads(line: string): boolean {
  if (/[|>`]|\$\(/.test(line)) return false;
  // A test of a running website can end differently on the same files. So can one that tries things by chance, or the newest packages on purpose.
  if (/\b(live|staging|deployed|remote|smoke|fuzz(ing)?|canary)\b/i.test(line)) return false;
  const m = /^(?:\.[\\/])?(mvn|gradle|make)w?(?:\.cmd|\.bat)?\s+(.+)$/.exec(line);
  // The script of a project can be called `build-and-deploy`.
  if (!m) return READS.test(line) && !/^(npm|yarn|pnpm)\b.*(deploy|publish|release|upload|push)/i.test(line);
  const words = m[2]!
    // These options take the next word with them.
    .replace(/(^|\s)(-f|--file|-pl|--projects|-T|-C|-p|--project-dir|-x|--tests)\s+\S+/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !/^-|^\w+=/.test(w));
  return words.length > 0 && words.every((w) => TASKS[m[1]!]!.test(w)) && !/release|deploy|publish/i.test(line);
}

function open(src: string) {
  const count = new LineCounter(),
    doc = parseDocument(src, { lineCounter: count });
  if (doc.errors.length) throw new Error('This isn’t a check we can read. It has a mistake in its YAML.');
  const jobs = doc.get('jobs', true),
    all = doc.toJS() as { jobs?: Record<string, Shape | null>; env?: unknown } | null,
    js = all?.jobs;
  if (!isMap(jobs) || !js) throw new Error('There are no jobs in this file.');
  return {
    count,
    env: JSON.stringify(all?.env ?? ''),
    list: jobs.items.map((i) => {
      const id = String(isScalar(i.key) ? i.key.value : i.key);
      return { id, node: i.value as Node | null, js: js[id] ?? {} };
    }),
  };
}
export function jobsOf(src: string): Job[] {
  const { list, env } = open(src);
  return list.map(({ id, js }) => ({
    id,
    secret: /\bsecrets\.(?!GITHUB_TOKEN\b)\w+/i.exec(env + JSON.stringify(js))?.[0],
    name: text(js.name) || id,
    steps: (Array.isArray(js.steps) ? js.steps : []).map((s) => ({
      name: text(s?.name),
      uses: text(s?.uses),
      run: text(s?.run),
    })),
  }));
}
/** The first thing in this job that leaves the computer, or nothing. */
export function sends(job: Job): string {
  for (const s of job.steps) {
    const m = SENDS.exec(s.run)?.[0];
    if (m) return m;
    if (s.uses && !KNOWN.test(s.uses) && SENDS_ACTION.test(s.uses)) return s.uses;
  }
  return '';
}
/** What plain rules can say without an AI. They only say yes when they know every part. */
export function byRules(job: Job): Judged {
  const out = sends(job);
  if (out) return { job: job.id, verdict: 'does-more', because: 'It sends something out.', quote: out };
  if (!job.steps.length)
    return { job: job.id, verdict: 'not-sure', because: 'Its steps live in another file.', quote: '' };
  // A test with a key of its own asks somebody else's server, and that can answer differently tomorrow.
  if (job.secret)
    return {
      job: job.id,
      verdict: 'not-sure',
      because: 'It’s handed a secret, so it may ask another website.',
      quote: job.secret,
    };
  const odd = job.steps.find((s) => s.uses && !KNOWN.test(s.uses));
  if (odd)
    return {
      job: job.id,
      verdict: 'not-sure',
      because: /^[.$]\//.test(odd.uses)
        ? 'This part lives in another file.'
        : 'Our rules don’t know what this part does.',
      quote: odd.uses,
    };
  const all = job.steps
      .flatMap((s) => s.run.replace(/\\\n/g, ' ').split(/\n|&&|;/))
      .flatMap((l) => (/^\s*(#|$)/.test(l) ? [] : l.trim())),
    strange = all.find((l) => !reads(l)),
    test = all.findLast(
      (l) => !/^(cd|set|mkdir|chmod|echo|rustup|sudo)\b|\b(ci|i|install|sync|mod)\b|^\w+ --?v(ersion)?$/i.test(l),
    );
  if (strange)
    return {
      job: job.id,
      verdict: 'not-sure',
      because: 'Our rules don’t know what this command does.',
      quote: strange,
    };
  return test
    ? {
        job: job.id,
        verdict: 'only-checks',
        because: 'Every part is one we know, and it only tests the files.',
        quote: test,
      }
    : { job: job.id, verdict: 'not-sure', because: 'Our rules can’t tell what it does.', quote: '' };
}
/**
 * Takes an AI's answer apart before anybody relies on it. The job has to exist, the words it quotes have to be in the file, and it can't
 * overrule the list of things that send. Whatever fails becomes "not sure", and a job we aren't sure about gets no gate.
 */
export function checkAnswer(src: string, jobs: Job[], said: Judged[]): Judged[] {
  const flat = (s: string) => s.replace(/\s+/g, ' ').trim(),
    whole = flat(src);
  return jobs.map((j) => {
    const mine = said.filter((x) => x.job === j.id),
      a = mine[0];
    if (!a || mine.length > 1)
      return { job: j.id, verdict: 'not-sure', because: 'The AI gave no clear answer for this job.', quote: '' };
    const out = sends(j),
      q = flat(a.quote),
      real = q.length >= 3 && whole.includes(q),
      was = { verdict: a.verdict, quote: q.slice(0, 160) };
    if (out && (a.verdict !== 'does-more' || !real))
      return {
        job: j.id,
        verdict: 'does-more',
        because: 'It sends something out. Our own rule decided this.',
        quote: out,
        was,
      };
    if (a.verdict !== 'not-sure' && !real)
      return {
        job: j.id,
        verdict: 'not-sure',
        because: 'The AI pointed at words that aren’t in the file.',
        quote: '',
        was,
      };
    return { ...a, quote: q };
  });
}

/** `npm run css` says little. What it stands for is in the project's package.json. */
export function scriptOf(line: string, pkg: string): { name: string; does: string } | null {
  const name = /^(?:npm|yarn|pnpm|bun)\s+(?:run(?:-script)?\s+)?([\w:.-]+)/.exec(line.trim())?.[1];
  if (!name) return null;
  try {
    const does = (JSON.parse(pkg) as { scripts?: Record<string, unknown> }).scripts?.[name];
    return typeof does === 'string' && does.trim() ? { name, does: does.trim() } : null;
  } catch {
    return null;
  }
}

/** Does a later job need something this job makes? If the gate skipped it, that job would find nothing there and break. */
function feeds(id: string, list: { id: string; js: Shape }[], src: string): boolean {
  const steps = (j: Shape) => (Array.isArray(j.steps) ? j.steps : []).map((s) => text(s?.uses)),
    others = list.filter((x) => x.id !== id),
    me = list.find((x) => x.id === id)!.js,
    waits = (j: Shape) => [j.needs].flat().includes(id);
  if ([`needs.${id}.outputs`, `needs['${id}']`, `needs["${id}"]`].some((x) => src.includes(x))) return true;
  if (!steps(me).some((u) => /upload-artifact|cache\/save/i.test(u))) return false;
  return others.some((o) => waits(o.js) || steps(o.js).some((u) => /download-artifact/i.test(u)));
}

const pad = (n: number) => ' '.repeat(n);
/** The lines to change so that these jobs get a gate. `open` projects don't need the extra permission. */
export function place(
  src: string,
  ids: string[],
  isPublic = true,
): { edits: Edit[]; placed: string[]; left: { job: string; why: string }[] } {
  const { count, list } = open(src),
    rows = src.split('\n'),
    at = (o: number) => count.linePos(o),
    edits: Edit[] = [],
    placed: string[] = [],
    left: { job: string; why: string }[] = [],
    key = (m: YAMLMap, k: string) => m.items.find((i) => isScalar(i.key) && i.key.value === k);
  for (const id of ids) {
    const j = list.find((x) => x.id === id),
      no = (why: string) => left.push({ job: id, why });
    if (!j || !isMap(j.node)) {
      no('We can’t find this job.');
      continue;
    }
    const steps = j.node.get('steps', true),
      list2 = Array.isArray(j.js.steps) ? j.js.steps : [];
    if (!isSeq(steps) || steps.flow) {
      no('Its steps live in another file.');
      continue;
    }
    if (j.node.anchor || steps.anchor) {
      no('Another job in this file borrows its lines.');
      continue;
    }
    if (list2.some((s) => /Carbon_Sense\/gate@/i.test(text(s?.uses)))) {
      no('It already has a gate.');
      continue;
    }
    if (steps.items.some((s) => isMap(s) && s.get('id') === 'gate')) {
      no('One of its steps is already called “gate”.');
      continue;
    }
    if (feeds(id, list, src)) {
      no('Another job uses what this one makes, so it always has to run.');
      continue;
    }
    const c = list2.findIndex((s) => /^actions\/checkout@/i.test(text(s?.uses)));
    if (c < 0) {
      no('It never gets the project’s files, so we can’t compare them.');
      continue;
    }
    if (list2[c]!.with?.repository || list2[c]!.with?.path) {
      no('It gets its files from another project or folder.');
      continue;
    }
    if (c === steps.items.length - 1) {
      no('Nothing happens after it gets the files.');
      continue;
    }
    const mine: Edit[] = [];
    let bad = '';
    steps.items.slice(c + 1).forEach((s) => {
      const first = isMap(s) && !s.flow ? s.items[0]?.key : null;
      if (!isMap(s) || !isScalar(first) || !first.range) {
        bad = 'One of its steps is written in a way we can’t change safely.';
        return;
      }
      const p = at(first.range[0]),
        row = rows[p.line - 1]!;
      if (!/^\s*-\s+$/.test(row.slice(0, p.col - 1))) {
        bad = 'One of its steps is written in a way we can’t change safely.';
        return;
      }
      const has = key(s, 'if');
      if (has) {
        const k = has.key as Node,
          v = has.value as Node | null,
          a = at(k.range![0]),
          b = v?.range ? at(Math.max(v.range[0], v.range[1] - 1)) : a;
        if (a.line !== b.line || !isScalar(v) || /[|>]/.test(rows[a.line - 1]!.slice(a.col + 2).trim()[0] ?? '')) {
          bad = 'One of its steps has a condition over several lines.';
          return;
        }
        const old = String(v.value).trim(),
          bare = /^\$\{\{([\s\S]*)\}\}$/.exec(old)?.[1]?.trim() ?? old;
        if (/\$\{\{/.test(bare)) {
          bad = 'One of its steps has a condition we can’t read.';
          return;
        }
        mine.push({
          line: a.line,
          remove: 1,
          add: [`${rows[a.line - 1]!.slice(0, a.col - 1)}if: ${OPEN} && (${bare})`],
        });
      } else
        mine.push({
          line: p.line,
          remove: 1,
          add: [`${row.slice(0, p.col - 1)}if: ${OPEN}`, `${pad(p.col - 1)}${row.slice(p.col - 1)}`],
        });
    });
    if (bad) {
      no(bad);
      continue;
    }
    // The gate goes on the line after the step that gets the files.
    const get = steps.items[c] as Node,
      own = /^\s*-/.exec(rows[at(get.range![0]).line - 1]!)?.[0].length;
    if (!own) {
      no('One of its steps is written in a way we can’t change safely.');
      continue;
    }
    let end = at(Math.max(get.range![0], get.range![1] - 1)).line;
    while (!rows[end - 1]!.trim()) end--;
    const lead = pad(own - 1),
      name = text(j.js.name);
    mine.push({
      line: end + 1,
      remove: 0,
      add: [
        `${lead}- uses: ${GATE_AT}`,
        `${lead}  id: gate`,
        ...(name && !/\$\{\{/.test(name) ? [`${lead}  with:`, `${lead}    job: ${JSON.stringify(name)}`] : []),
      ],
    });
    if (!isPublic && !key(j.node, 'permissions')) {
      const s = at((key(j.node, 'steps')!.key as Node).range![0]);
      mine.push({
        line: s.line,
        remove: 0,
        add: [`${pad(s.col - 1)}permissions:`, `${pad(s.col + 1)}contents: read`, `${pad(s.col + 1)}actions: read`],
      });
    }
    edits.push(...mine);
    placed.push(id);
  }
  return { edits, placed, left };
}
