import type { Language, Node, Parser } from 'web-tree-sitter';
import { RUNS, type Runs } from '@cs/energy';
import { readActions } from './actions.ts';
import { bigUses, readCode } from './code.ts';
import { follow } from './far.ts';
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
/** The line where the loop around a find begins. `rows.map(row => …)` is one too. */
function loopLine(n: Node): number | undefined {
  for (let p = n.parent; p; p = p.parent) {
    if (/^(for|while|do|enhanced_for|for_in)_statement$|_comprehension$|^generator_expression$/.test(p.type))
      return p.startPosition.row + 1;
    if (/^(arrow_function|function_expression|lambda_expression)$/.test(p.type)) {
      const call = p.parent?.parent;
      if (
        call &&
        /\.(map|forEach|filter|flatMap|some|every|reduce|find)\s*\($/.test(
          call.text.slice(0, p.startIndex - call.startIndex),
        )
      )
        return call.startPosition.row + 1;
    }
    if (/^(function_definition|function_declaration|method_definition|method_declaration|class_body)$/.test(p.type))
      return;
  }
}
/** Files longer than this are nearly always made by a machine. */
const BIG = 500_000;
/** Finds waste. Nothing here opens a connection or saves anything. */
export async function scan(
  files: SourceFile[],
  tools: Tools,
  o: {
    size?: number;
    locks?: string[];
    /** These files are one project, with its top folder as the top. */
    whole?: boolean;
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
    // Tests and copies of libraries aren't what the project does.
    far = follow(
      list.filter((f) => f.lang !== 'actions' && f.lang !== 'java' && f.text.length <= BIG && !isTest(f.path)),
      (f, use) => {
        const known = f.lang === 'actions' ? null : tools.langs[f.lang];
        if (!known) return null;
        tools.parser.setLanguage(known);
        const tree = tools.parser.parse(f.text);
        try {
          return tree && use(tree.rootNode);
        } catch {
          return null;
        } finally {
          tree?.delete();
        }
      },
    ),
    out: Finding[] = [],
    size = o.size ?? files.length,
    // GitHub only runs what lies in the top folder. A folder without any there may hold several projects, each with a top of its own.
    whole = o.whole || files.some((f) => f.path.startsWith('.github/workflows/'));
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
      loop?: number,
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
        ...(loop && loop < line && { loop }),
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
      if (whole && !f.path.startsWith('.github/')) {
        o.skip?.(f.path, 'GitHub only runs checks in the top folder');
        continue;
      }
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
        : readCode(tree.rootNode, f.lang, f.text, uses, isTest(f.path) ? undefined : far(f)))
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
            r.rule === 'heavy-dependency' ? undefined : loopLine(r.node),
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
/** Files that somebody starts by hand now and then. In 120 projects we read, no find in one of these was worth a look. */
const BY_HAND =
  /(^|\/)(scripts?|commands|seeds?|seeders?|migrations?|alembic|evals?|evaluations?|tools?|examples?|demos?)\/|(^|[/_.-])(seed|migrat\w*|backfill|setup)[^/]*$/i;
/** Writing row by row is often needed, and reading row by row hardly ever. 6 of the 7 finds that were worth a look only read. */
const WRITES = /insert|update|delete|upsert|create|save|setdoc|remove/i;
/** How bad the pattern is, times how often it runs. Nobody has said how often yet? Then we guess once a day, or once in a while. */
export const score = (f: Finding) =>
  RULES[f.rule].weight *
  (f.sure === 'high' ? 1 : 0.7) *
  (f.rule === 'n-plus-one-query' && WRITES.test(f.code.split('\n', 3).join(' ')) ? 0.8 : 1) *
  Math.log10(RUNS[(f.runs ?? (BY_HAND.test(f.file) ? 'rarely' : 'daily')) as Runs].year + 1);
/** Worst first. Each find of a kind counts a little less than the one before it, so the top isn't ten times the same. */
export const rank = (l: Finding[]) => {
  const by = new Map<string, Finding[]>(),
    out: Finding[] = [];
  for (const f of [...l].sort((a, b) => score(b) - score(a) || a.file.localeCompare(b.file) || a.line - b.line))
    by.set(f.rule, [...(by.get(f.rule) ?? []), f]);
  const rows = [...by.values()].map((list) => ({ list, at: 0 }));
  while (out.length < l.length) {
    let best = -1,
      top: (typeof rows)[number] | null = null;
    for (const r of rows) {
      const s = r.at < r.list.length ? score(r.list[r.at]!) * 0.85 ** r.at : -1;
      if (s > best) {
        best = s;
        top = r;
      }
    }
    out.push(top!.list[top!.at++]!);
  }
  return out;
};
