import type { Language, Parser } from 'web-tree-sitter';
import { RUNS, type Runs } from '@cs/energy';
import { readActions } from './actions.ts';
import { bigUses, readCode } from './code.ts';
import { readJava } from './java.ts';
import { copied, isTest, langOf, minified } from './files.ts';
import { RULES } from './rules.ts';
import type { Finding, Lang, SourceFile } from './types.ts';
export * from './types.ts';
export * from './files.ts';
export * from './rules.ts';
export * from './patch.ts';
/** The site only fetches the languages a project has, so some may be missing. */
export type Tools = { parser: Parser; langs: Partial<Record<Exclude<Lang, 'actions'>, Language>> };
export type Progress = (done: number, all: number, path: string) => void;
/** Files longer than this are nearly always made by a machine. */
const BIG = 500_000;
/** Finds waste. Nothing here opens a connection or saves anything. */
export async function scan(
  files: SourceFile[],
  tools: Tools,
  o: {
    size?: number;
    locks?: string[];
    progress?: Progress;
    stop?: () => boolean;
    skip?: (path: string, why: string) => void;
  } = {},
): Promise<Finding[]> {
  const list = files.flatMap((f) => {
      const lang = langOf(f.path);
      return lang && !minified(f.text) ? [{ ...f, lang }] : [];
    }),
    uses = bigUses(list),
    out: Finding[] = [],
    size = o.size ?? files.length;
  for (const [i, f] of list.entries()) {
    if (o.stop?.()) break;
    o.progress?.(i, list.length, f.path);
    if (i % 8 === 7) await new Promise((r) => setTimeout(r, 0));
    const lines = f.text.split('\n'),
      seen = new Set<string>();
    const add = (
      rule: Finding['rule'],
      line: number,
      end: number,
      sure: Finding['sure'],
      fix: Finding['fix'],
      also?: number[],
      inside?: Finding['inside'],
      own?: Partial<Finding>,
    ) => {
      const id = `${f.path}:${line}:${rule}`;
      if (seen.has(id)) return;
      seen.add(id);
      const R = RULES[rule],
        from = Math.max(0, line - 1),
        to = Math.min(lines.length, Math.max(end, line), line + 7);
      out.push({
        id,
        rule,
        file: f.path,
        line,
        ...(also && { also }),
        ...(inside && { inside }),
        code: lines.slice(from, to).join('\n'),
        why: R.why,
        fineWhen: R.fineWhen,
        todo: R.todo,
        ...own,
        sure,
        runs: null,
        fix,
      });
    };
    if (f.text.length > BIG) {
      o.skip?.(f.path, 'it’s over half a megabyte');
      continue;
    }
    // One odd file must never stop the others.
    if (f.lang === 'actions') {
      try {
        for (const r of readActions(f.text, f.path, size, o.locks)) add(r.rule, r.line, r.line + 1, r.sure, r.fix);
      } catch {
        o.skip?.(f.path, 'it isn’t valid YAML');
      }
      continue;
    }
    if (copied(f.path, f.text)) {
      o.skip?.(f.path, 'it’s a copy of somebody else’s library');
      continue;
    }
    const known = tools.langs[f.lang];
    if (!known) {
      o.skip?.(f.path, 'we couldn’t load what reads this language');
      continue;
    }
    tools.parser.setLanguage(known);
    const tree = tools.parser.parse(f.text);
    if (!tree) continue;
    try {
      for (const r of f.lang === 'java'
        ? readJava(tree.rootNode, f.text)
        : readCode(tree.rootNode, f.lang, f.text, uses))
        // Tests hold odd loops on purpose and run now and then. In ten projects, no find in a test was worth a look.
        if (!isTest(f.path))
          add(
            r.rule,
            r.node.startPosition.row + 1,
            Math.max(r.node.endPosition.row + 1, ...(r.also ?? [])),
            r.sure,
            r.fix ?? null,
            r.also,
            r.inside,
            r.own,
          );
    } catch {
      o.skip?.(f.path, 'its code is nested too deep for us');
    } finally {
      tree.delete();
    }
  }
  o.progress?.(list.length, list.length, '');
  return rank(out);
}
/** How bad the pattern is, times how often it runs. Nobody has said how often yet? Then it counts as once a day. */
export const score = (f: Finding) =>
  RULES[f.rule].weight * (f.sure === 'high' ? 1 : 0.7) * Math.log10(RUNS[(f.runs ?? 'daily') as Runs].year + 1);
export const rank = (l: Finding[]) =>
  [...l].sort((a, b) => score(b) - score(a) || a.file.localeCompare(b.file) || a.line - b.line);
