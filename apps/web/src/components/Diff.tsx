import { hunks, type Edit } from '@cs/scan';
/** Old lines on pale red with a minus, new lines on pale green with a plus. */
export function Diff({ text, edits, around = 2 }: { text: string; edits: Edit[]; around?: number }) {
  return (
    <div className="code" role="group" aria-label="The change" tabIndex={0}>
      {hunks(text, edits, around).map((h, i) => (
        <pre key={i}>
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
export function Code({ text, line, also = [] }: { text: string; line: number; also?: number[] }) {
  return (
    <div className="code" role="group" aria-label="The code" tabIndex={0}>
      <pre>
        {text.split('\n').map((l, i) => (
          <span key={i} data-kind={i && !also.includes(line + i) ? 'same' : 'here'}>
            <i aria-hidden="true">{line + i}</i>
            <b> </b>
            {l || ' '}
            {'\n'}
          </span>
        ))}
      </pre>
    </div>
  );
}
