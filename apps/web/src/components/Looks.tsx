'use client';
import { RULES, type RuleId, type SourceFile } from '@cs/scan';
import { useState } from 'react';
import { LOOKS } from '@/content/looks';
import { Code } from './Diff';
const ALL = Object.keys(RULES) as RuleId[],
  GROUPS = [
    { name: 'In your code', list: ALL.filter((r) => !r.startsWith('ci-')) },
    { name: 'In GitHub Actions', list: ALL.filter((r) => r.startsWith('ci-')) },
  ],
  whole = (text: string): [number, number][] => [[1, text.split('\n').length]];
/** Everything the scanner looks for, each with a small example: press one to see the waste, and a better way wiped over it. */
export function Looks({ onTry }: { onTry: (name: string, file: SourceFile) => void }) {
  const [at, pick] = useState<RuleId>('busy-polling'),
    [better, turn] = useState(false),
    rule = RULES[at],
    look = LOOKS[at],
    go = (r: RuleId) => {
      pick(r);
      turn(false);
    };
  return (
    <section className="looks" aria-labelledby="looks">
      <h2 id="looks">What it looks for</h2>
      <label className="looks-pick">
        <span>Pattern</span>
        <select value={at} onChange={(e) => go(e.target.value as RuleId)}>
          {GROUPS.map((g) => (
            <optgroup key={g.name} label={g.name}>
              {g.list.map((r) => (
                <option key={r} value={r}>
                  {RULES[r].name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="looks-two">
        <div className="looks-list">
          {GROUPS.map((g) => (
            <div key={g.name} role="group" aria-label={g.name}>
              <h3>{g.name}</h3>
              {g.list.map((r) => (
                <button key={r} type="button" aria-pressed={r === at} onClick={() => go(r)}>
                  {RULES[r].name}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="looks-one">
          <div aria-live="polite">
            <h3>{rule.name}</h3>
            <p>{rule.why}</p>
          </div>
          <fieldset className="pills">
            <legend className="vh">Which way to show</legend>
            {[false, true].map((b) => (
              <label key={String(b)}>
                <input type="radio" name="looks-way" checked={better === b} onChange={() => turn(b)} />
                <span>{b ? 'Better' : 'Wasteful'}</span>
              </label>
            ))}
          </fieldset>
          <div className="looks-code" data-better={better || undefined} key={at}>
            <div inert={better}>
              <Code text={look.waste} parts={whole(look.waste)} hot={[look.line]} />
            </div>
            <div inert={!better}>
              <Code text={look.better} parts={whole(look.better)} hot={[]} />
            </div>
          </div>
          <p>
            <b>Fine when:</b> {rule.fineWhen.charAt(0).toLowerCase() + rule.fineWhen.slice(1)}
          </p>
          {/* A workflow is only worth a word in a project with many files, so one file alone would find nothing. */}
          {!at.startsWith('ci-') && (
            <button
              type="button"
              className="btn"
              data-kind="line"
              onClick={() => onTry(look.path, { path: look.path, text: look.waste })}
            >
              Have the scanner read this one
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
