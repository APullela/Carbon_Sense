'use client';
import { projectOf, wordOf } from '@cs/repeats';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { Main } from './Main';
export const TRY = ['twbs/bootstrap', 'freeCodeCamp/freeCodeCamp', 'microsoft/vscode'];
/** Type a project, or take one of three. The answer opens on its own page, with its own address. */
export function ProjectBox({
  onLook,
  busy,
  value,
  more = [],
  go,
}: {
  /** On the Repeats page the answer comes right here. */
  onLook?: (text: string) => void;
  busy?: boolean;
  value?: string;
  more?: string[];
  /** On the scanner's page it says something else, and has no examples. */
  go?: string;
}) {
  const [typed, type] = useState(value ?? ''),
    [bad, setBad] = useState(false),
    router = useRouter(),
    id = useId();
  useEffect(() => {
    if (value) type(value);
  }, [value]);
  useEffect(() => {
    if (!onLook) router.prefetch('/repeats');
  }, [router, onLook]);
  const look = (text: string) => {
    if (onLook) return onLook(text);
    // Half a name is enough. The next page asks which one it is.
    const of = projectOf(text) ?? (wordOf(text) && text.trim());
    setBad(!of);
    if (of) router.push(`/repeats?of=${projectOf(of) ? of : encodeURIComponent(of)}`);
  };
  return (
    <div className="askbox">
      <label htmlFor={id} data-calm="">
        A public project on GitHub
      </label>
      {/* A plain form and plain links, so they work before the code has arrived on a slow phone. */}
      <form
        className="askbox-form"
        data-calm=""
        data-up=""
        action={go ? '/scan' : '/repeats'}
        onSubmit={(e) => {
          e.preventDefault();
          // What somebody typed before the code was there is only in the field itself.
          const text = String(new FormData(e.currentTarget).get('of') ?? '');
          type(text);
          look(text);
        }}
      >
        <input
          id={id}
          type="text"
          name="of"
          value={typed}
          placeholder="owner/project"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={bad || undefined}
          aria-describedby={bad ? `${id}-bad` : undefined}
          onChange={(e) => type(e.target.value)}
        />
        <Main type="submit" className="go">
          {busy ? 'Looking' : (go ?? 'Find repeats')}
        </Main>
      </form>
      {!go && (
        <p className="askbox-try" data-calm="">
          <span>Or try</span>
          {[...TRY, ...more].map((t) => (
            <a
              key={t}
              translate="no"
              href={`/repeats?of=${t}`}
              onClick={(e) => {
                // A new tab stays a new tab.
                if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                type(t);
                look(t);
              }}
            >
              {t.split('/')[1]}
            </a>
          ))}
        </p>
      )}
      {bad && (
        <p id={`${id}-bad`} role="alert" className="askbox-bad" data-calm="">
          Type it like owner/project, or paste the address from GitHub.
        </p>
      )}
    </div>
  );
}
