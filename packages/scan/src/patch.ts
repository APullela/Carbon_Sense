import type { Edit, Finding } from './types.ts';
const brings = (e: Edit) => !e.remove && /^(import|from|const .*require)\b/.test(e.add[0] ?? '');
/**
 * Files from Windows end their lines with \r\n, so new lines get the same ending as the ones around them. And when several fixes add
 * something at the same line, what they import goes first.
 */
function ready(text: string, edits: Edit[]): Edit[] {
  const list = [...edits.filter(brings), ...edits.filter((e) => !brings(e))];
  return text.includes('\r\n')
    ? list.map((e) => ({ ...e, add: e.add.map((a) => (a.endsWith('\r') ? a : `${a}\r`)) }))
    : list;
}
export function apply(text: string, edits: Edit[]) {
  const l = text.split('\n');
  // From the bottom up. Of two that go in at the same line, the first one in the list has to end up on top, so it goes in last.
  for (const e of ready(text, edits)
    .reverse()
    .sort((a, b) => b.line - a.line || b.remove - a.remove))
    l.splice(e.line - 1, e.remove, ...e.add);
  return l.join('\n');
}
export type DiffLine = { kind: 'same' | 'old' | 'new'; text: string; n: number };
/** The change, with a few lines around it, as a list anyone can draw. */
export function hunks(
  text: string,
  edits: Edit[],
  around = 3,
): { oldStart: number; newStart: number; lines: DiffLine[] }[] {
  const src = text.split('\n'),
    order = ready(text, edits).sort((a, b) => a.line - b.line || a.remove - b.remove),
    out: { oldStart: number; newStart: number; lines: DiffLine[] }[] = [];
  let shift = 0,
    end = -1;
  for (const e of order) {
    const from = Math.max(1, e.line - around);
    let h = out.at(-1);
    if (h && from <= end + 1) {
      for (let i = end + 1; i < e.line; i++) h.lines.push({ kind: 'same', text: src[i - 1]!, n: i });
    } else {
      h = { oldStart: from, newStart: from + shift, lines: [] };
      out.push(h);
      for (let i = from; i < e.line; i++) h.lines.push({ kind: 'same', text: src[i - 1]!, n: i });
    }
    for (let i = 0; i < e.remove; i++) h.lines.push({ kind: 'old', text: src[e.line - 1 + i]!, n: e.line + i });
    for (const a of e.add) h.lines.push({ kind: 'new', text: a, n: e.line });
    shift += e.add.length - e.remove;
    end = e.line + e.remove - 1;
    const next = order[order.indexOf(e) + 1],
      stop = Math.min(src.length, end + around, next ? next.line - 1 : Infinity);
    for (let i = end + 1; i <= stop; i++) h.lines.push({ kind: 'same', text: src[i - 1]!, n: i });
    end = Math.max(end, stop);
  }
  return out;
}
const MARK = { same: ' ', old: '-', new: '+' };
/** A file can stop without an empty line at the end. Git wants to hear that about its last line before, and about its last line after. */
function open(lines: DiffLine[], last: number): string[] {
  const at = lines.findLastIndex((l) => l.kind !== 'new' && l.n === last),
    out = lines.map((l) => MARK[l.kind] + l.text),
    end = '\n\\ No newline at end of file';
  if (at < 0) return out;
  if (at === lines.length - 1) out[at] += end;
  else {
    // Something comes after it now, so the old last line changes too: it gets an ending.
    out[at] = `-${lines[at]!.text}${end}${lines[at]!.kind === 'same' ? `\n+${lines[at]!.text}` : ''}`;
    out[out.length - 1] += end;
  }
  return out;
}
/** A patch that `git apply` understands. */
export function toPatch(files: { path: string; text: string; edits: Edit[] }[]) {
  return files
    .filter((f) => f.edits.length)
    .map((f) => {
      const tail = f.text.endsWith('\n'),
        text = tail ? f.text.slice(0, -1) : f.text,
        last = text.split('\n').length;
      return `diff --git a/${f.path} b/${f.path}\n--- a/${f.path}\n+++ b/${f.path}\n${hunks(text, f.edits)
        .map((h) => {
          const o = h.lines.filter((l) => l.kind !== 'new').length,
            n = h.lines.filter((l) => l.kind !== 'old').length;
          return `@@ -${o ? h.oldStart : h.oldStart - 1},${o} +${h.newStart},${n} @@\n${open(h.lines, tail ? -1 : last).join('\n')}`;
        })
        .join('\n')}\n`;
    })
    .join('');
}
/** A clear request anyone can paste into Claude Code. */
export function askClaude(f: Finding, name: string) {
  return `Fix one wasteful piece of code. Change as little as possible.\n\nFile: ${f.file}, line ${f.line}${f.also ? `, and in the same loop line ${f.also.join(', ')}` : ''}${f.loop ? `. The loop begins on line ${f.loop}` : ''}${f.inside ? `. The loop calls ${f.inside.name}, and that does it on line ${f.inside.line}${f.inside.file ? ` of ${f.inside.file}` : ''}` : ''}\nWhat's wasteful: ${name} (${f.rule})\nWhy: ${f.why}\nIt's fine when: ${f.fineWhen}\n\nThe code now:\n${f.code}\n\nPlease:\n- Keep the behavior exactly the same, including errors and the order of results.\n- Don't rename, reformat or improve anything else, and don't add a dependency.\n- If you can't be sure it stays the same, don't guess. Tell me what you'd need to know.\n- Run the project's tests before and after, and tell me the result.\n`;
}
