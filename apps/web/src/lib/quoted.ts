export type Mark = { job: string; verdict: string; line: number; from: number; to: number };
export type Row = { n: number; text: string; marks: Mark[] } | { gap: number };
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();
/** The line where each job's quoted words stand, and from which letter to which. Without a quote it's the line with the job's own name. */
export function marksOf(file: string, jobs: { job: string; verdict: string; quote: string }[]): Mark[] {
  const lines = file.split('\n'),
    top = Math.max(
      0,
      lines.findIndex((l) => /^jobs\s*:/.test(l)),
    ),
    heads = jobs.map(({ job }) =>
      lines.findIndex(
        (l, i) => i > top && new RegExp(`^\\s+(['"]?)${job.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1\\s*:`).test(l),
      ),
    );
  return jobs.flatMap(({ job, verdict, quote }, k) => {
    const head = heads[k]!;
    if (head < 0) return [];
    const end = Math.min(lines.length, ...heads.filter((h) => h > head)),
      want = flat(quote);
    for (let i = head; want && i < end; i++) {
      const l = lines[i]!,
        at = l.indexOf(quote.trim());
      if (at >= 0) return [{ job, verdict, line: i, from: at, to: at + quote.trim().length }];
      const one = flat(l);
      // A quote can run over several lines, or the file can have more spaces than the quote.
      if (one.length > 3 && (one.includes(want) || want.startsWith(one)))
        return [{ job, verdict, line: i, from: l.length - l.trimStart().length, to: l.trimEnd().length }];
    }
    const from = lines[head]!.length - lines[head]!.trimStart().length;
    return [{ job, verdict, line: head, from, to: lines[head]!.trimEnd().length }];
  });
}
/** The lines worth showing: all of a short file, and of a long one only those around the marks. */
export function rowsOf(file: string, marks: Mark[], all = 30, around = 2): Row[] {
  const lines = file.trimEnd().split('\n'),
    keep = (i: number) => lines.length <= all || marks.some((m) => Math.abs(m.line - i) <= around),
    out: Row[] = [];
  lines.forEach((text, i) => {
    const last = out.at(-1);
    if (keep(i)) out.push({ n: i + 1, text, marks: marks.filter((m) => m.line === i) });
    else if (last && 'gap' in last) last.gap++;
    else out.push({ gap: 1 });
  });
  return out;
}
/** The AI doesn't always write a capital and a full stop. Nothing else about its words changes. */
export const sentence = (s: string) => {
  const t = s.trim();
  return t && t[0]!.toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.');
};
