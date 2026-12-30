import type { Edit } from './place.ts';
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
