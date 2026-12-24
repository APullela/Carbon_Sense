import { parseDocument } from 'yaml';
import type { Fix, RuleId } from './types.ts';
export type RawLine = { rule: RuleId; line: number; sure: 'high' | 'medium'; fix: Fix | null };
const INSTALL =
  /\b(npm (ci|install|i)|yarn( install)?|pnpm (i|install)|pip3? install|poetry install|bundle install|uv (sync|pip install))\b/;
type Step = { uses?: string; run?: string; with?: Record<string, unknown> };
type Flow = {
  name?: string;
  on?: unknown;
  concurrency?: unknown;
  jobs?: Record<string, { steps?: Step[]; concurrency?: unknown }>;
};
/** GitHub Actions files. `size` is how many files the project has: a path filter isn't worth it in a small one. */
export function readActions(text: string, path: string, size: number): RawLine[] {
  const doc = parseDocument(text);
  if (doc.errors.length) throw new Error('It isn’t valid YAML');
  const y = doc.toJS() as Flow | null;
  if (!y || typeof y !== 'object' || !y.jobs || typeof y.jobs !== 'object') return [];
  const lines = text.split('\n'),
    out: RawLine[] = [],
    on = y.on ?? (y as Record<string, unknown>)['true'],
    events = typeof on === 'string' ? [on] : Array.isArray(on) ? (on as string[]) : Object.keys((on as object) ?? {}),
    conf =
      on && typeof on === 'object' && !Array.isArray(on)
        ? (on as Record<
            string,
            { paths?: unknown; 'paths-ignore'?: unknown; tags?: unknown; branches?: unknown } | null
          >)
        : {};
  const at = (re: RegExp, from = 0) => {
    const i = lines.findIndex((l, n) => n >= from && re.test(l));
    return i < 0 ? 1 : i + 1;
  };
  for (const job of Object.values(y.jobs)) {
    const steps = Array.isArray(job?.steps) ? job.steps.filter((s) => s && typeof s === 'object') : [],
      bad = steps.find((s) => typeof s.run === 'string' && INSTALL.test(s.run));
    if (!bad) continue;
    if (
      steps.some(
        (s) =>
          /cache/i.test(String(s.uses ?? '')) ||
          s.with?.cache ||
          s.with?.['enable-cache'] ||
          s.with?.['bundler-cache'] ||
          /setup-uv/.test(String(s.uses ?? '')),
      )
    )
      continue;
    const word = INSTALL.exec(bad.run!)![0],
      line = at(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))),
      node = /^(npm|yarn|pnpm)/.exec(word)?.[1],
      pip = /^pip/.test(word) ? 'pip' : /^poetry/.test(word) ? 'poetry' : null,
      setup = lines.findIndex((l) =>
        (node ? /uses:\s*actions\/setup-node@/ : /uses:\s*actions\/setup-python@/).test(l),
      );
    let fix: Fix | null = null;
    if (setup >= 0 && (node || pip)) {
      const w = lines.findIndex((l, n) => n > setup && n < setup + 3 && /^\s*with:\s*$/.test(l)),
        inner = w > 0 ? /^\s*/.exec(lines[w + 1] ?? '')![0] : '',
        kind = node ?? pip;
      if (w > 0)
        fix = {
          edits: [{ line: w + 2, remove: 0, add: [`${inner}cache: ${kind}`] }],
          changed: `Packages from ${kind} are kept between runs.`,
          careful: 'It needs a lock file or a requirements file in the repo.',
        };
    }
    out.push({ rule: 'ci-no-cache', line, sure: 'high', fix });
  }
  const release =
      /release|deploy|publish|pages/i.test(`${y.name ?? ''} ${path} ${Object.keys(y.jobs).join(' ')}`) ||
      events.includes('release') ||
      !!conf.push?.tags,
    often = events.some((e) => e === 'push' || e === 'pull_request');
  if (often && !release && !y.concurrency && !Object.values(y.jobs).some((j) => j?.concurrency)) {
    const jobs = at(/^jobs:/);
    out.push({
      rule: 'ci-no-cancel',
      line: at(/^['"]?on['"]?:/),
      sure: 'medium',
      fix: {
        edits: [
          {
            line: jobs,
            remove: 0,
            add: [
              'concurrency:',
              '  group: ${{ github.workflow }}-${{ github.ref }}',
              '  cancel-in-progress: true',
              '',
            ],
          },
        ],
        changed: 'A new push stops the run before it.',
        careful: 'Leave this out if every run has to finish, such as a release.',
      },
    });
  }
  if (
    often &&
    !release &&
    size >= 30 &&
    !['push', 'pull_request'].some((e) => conf[e]?.paths || conf[e]?.['paths-ignore'])
  )
    out.push({ rule: 'ci-no-path-filter', line: at(/^['"]?on['"]?:/), sure: 'medium', fix: null });
  return out;
}
