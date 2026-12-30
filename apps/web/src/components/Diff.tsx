import { hunks } from '@cs/repeats/patch';
import type { Edit } from '@cs/repeats/place';
/** Old lines on pale red with a minus, new lines on pale gray with a plus. */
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
