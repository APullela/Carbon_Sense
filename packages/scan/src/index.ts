import type { Language, Parser } from 'web-tree-sitter';
import { RUNS, type Runs } from '@cs/energy';
import { readActions } from './actions.ts';
import { bigUses, readCode } from './code.ts';
import { RULES } from './rules.ts';
import type { Finding, Lang, SourceFile } from './types.ts';
export * from './types.ts'; export * from './rules.ts'; export * from './patch.ts';
export type Tools = { parser: Parser; langs: Record<Exclude<Lang, 'actions'>, Language> };
const SKIP = /(^|\/)(node_modules|\.git|\.next|dist|build|out|coverage|venv|\.venv|env|__pycache__|vendor|target|\.tox|site-packages)(\/|$)|\.min\.(js|mjs)$|\.d\.ts$/, MB = 1024 * 1024;
export function langOf(path: string): Lang | null { if (/(^|\/)\.github\/workflows\/[^/]+\.ya?ml$/.test(path)) return 'actions'; const e = /\.(\w+)$/.exec(path)?.[1]; return e === 'py' ? 'python' : e === 'js' || e === 'mjs' || e === 'cjs' || e === 'jsx' ? 'javascript' : e === 'ts' || e === 'mts' || e === 'cts' ? 'typescript' : e === 'tsx' ? 'tsx' : null; }
export const wanted = (path: string, size: number) => !SKIP.test(path) && size <= MB && langOf(path) !== null;
/** One very long line means a machine wrote it. */
export const minified = (t: string) => t.length > 5000 && t.length / (t.split('\n').length || 1) > 300;
export type Progress = (done: number, all: number, path: string) => void;
/** Finds waste. Nothing here opens a connection or saves anything. */
export async function scan(files: SourceFile[], tools: Tools, o: { size?: number; progress?: Progress; stop?: () => boolean } = {}): Promise<Finding[]> {
  const list = files.flatMap((f) => { const lang = langOf(f.path); return lang && !minified(f.text) ? [{ ...f, lang }] : []; }), uses = bigUses(list), out: Finding[] = [], size = o.size ?? files.length;
  for (const [i, f] of list.entries()) {
    if (o.stop?.()) break; o.progress?.(i, list.length, f.path); if (i % 8 === 7) await new Promise((r) => setTimeout(r, 0)); const lines = f.text.split('\n'), seen = new Set<string>();
    const add = (rule: Finding['rule'], line: number, end: number, sure: Finding['sure'], fix: Finding['fix']) => { const id = `${f.path}:${line}:${rule}`; if (seen.has(id)) return; seen.add(id); const R = RULES[rule], from = Math.max(0, line - 1), to = Math.min(lines.length, Math.max(end, line), line + 7); out.push({ id, rule, file: f.path, line, code: lines.slice(from, to).join('\n'), why: R.why, fineWhen: R.fineWhen, sure, runs: null, fix }); };
    if (f.lang === 'actions') { for (const r of readActions(f.text, f.path, size)) add(r.rule, r.line, r.line + 1, r.sure, r.fix); continue; }
    tools.parser.setLanguage(tools.langs[f.lang]); const tree = tools.parser.parse(f.text); if (!tree) continue;
    try { for (const r of readCode(tree.rootNode, f.lang, f.text, uses)) add(r.rule, r.node.startPosition.row + 1, r.node.endPosition.row + 1, r.sure, r.fix ?? null); } finally { tree.delete(); }
  }
  o.progress?.(list.length, list.length, ''); return rank(out);
}
/** How bad the pattern is, times how often it runs. Nobody has said how often yet? Then it counts as once a day. */
export const score = (f: Finding) => RULES[f.rule].weight * (f.sure === 'high' ? 1 : 0.7) * Math.log10(RUNS[(f.runs ?? 'daily') as Runs].year + 1);
export const rank = (l: Finding[]) => [...l].sort((a, b) => score(b) - score(a) || a.file.localeCompare(b.file) || a.line - b.line);
