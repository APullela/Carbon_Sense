import { hunks, type Edit } from '@cs/scan';
/** Old lines on pale red with a minus, new lines on pale green with a plus. */
export function Diff({ text, edits, around = 2 }: { text: string; edits: Edit[]; around?: number }) {
  return (
    <div className="code" role="group" aria-label="The change" tabIndex={0}>
      {hunks(text, edits, around).map((h, i) => (
        <pre translate="no" key={i}>
          {h.lines.map((l, k) => (
            <span key={k} data-kind={l.kind}>
              <i aria-hidden="true">{l.kind === 'new' ? '' : l.n}</i>
              <b>{l.kind === 'old' ? '−' : l.kind === 'new' ? '+' : ' '}</b>
              <span className="vh">{l.kind === 'old' ? 'Old: ' : l.kind === 'new' ? 'New: ' : ''}</span>
              {l.text || ' '}
              {'\n'}
            </span>
          ))}
        </pre>
      ))}
    </div>
  );
}
/** How many spaces every one of these lines begins with. On a phone, code deep inside other code would begin outside of the window. */
const indent = (lines: string[]) => {
  const l = lines.filter((x) => x.trim()),
    first = /^[ \t]*/.exec(l[0] ?? '')![0];
  let n = first.length;
  while (n && !l.every((x) => x.startsWith(first.slice(0, n)))) n--;
  return n;
};
/** Pieces of a file, from one line to another, with the lines it's about marked. */
export function Code({ text, parts, hot }: { text: string; parts: [from: number, to: number][]; hot: number[] }) {
  const lines = text.split('\n'),
    cut = indent(parts.flatMap(([a, b]) => lines.slice(a - 1, b)));
  return (
    <div className="code" role="group" aria-label="The code" tabIndex={0}>
      {parts.map(([a, b]) => (
        <pre translate="no" key={a}>
          {lines.slice(a - 1, b).map((l, i) => (
            <span key={i} data-kind={hot.includes(a + i) ? 'here' : 'same'}>
              <i aria-hidden="true">{a + i}</i>
              <b> </b>
              {hot.includes(a + i) && <span className="vh">This line: </span>}
              {l.slice(cut) || ' '}
              {'\n'}
            </span>
          ))}
        </pre>
      ))}
    </div>
  );
}
