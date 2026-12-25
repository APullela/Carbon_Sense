'use client';
import { langOf, type Edit, type Finding } from '@cs/scan';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { secretIn } from '@/lib/secrets';
import { Code } from './Diff';
let known: Promise<boolean> | null = null;
/** Off unless the owner has added a key. Shows the exact lines first, and sends nothing without a yes (SPEC 9.2). */
export function AskClaude({ finding: f, text, onFix }: { finding: Finding; text: string; onFix: (e: Edit[]) => void }) {
  const [on, setOn] = useState(false),
    [open, setOpen] = useState(false),
    [state, set] = useState<'ask' | 'wait' | 'done'>('ask'),
    [words, say] = useState(''),
    box = useRef<HTMLDialogElement>(null),
    lines = text.split('\n'),
    from = Math.max(1, f.line - 14),
    to = Math.min(lines.length, f.line + 26),
    part = lines.slice(from - 1, to).join('\n'),
    secret = secretIn(part);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_HELPER) return;
    known ??= fetch('/api/fix', { signal: AbortSignal.timeout(5000) })
      .then((r) => (r.ok ? r.json() : { on: false }))
      .then((x: { on?: boolean }) => x.on === true)
      .catch(() => false);
    void known.then(setOn);
  }, []);
  useEffect(() => {
    if (open) box.current?.showModal();
  }, [open]);
  if (!on) return null;
  const go = async () => {
    if (state === 'wait') return;
    set('wait');
    say('');
    try {
      const r = await fetch('/api/fix', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          signal: AbortSignal.timeout(100_000),
          body: JSON.stringify({
            rule: f.rule,
            path: f.file.split('/').at(-1),
            language: langOf(f.file),
            snippet: part,
            line: from,
            yes: true,
          }),
        }),
        v = (await r.json()) as {
          safe?: boolean;
          new_code?: string | null;
          what_changed?: string;
          could_go_wrong?: string;
          need_to_know?: string | null;
          error?: string;
        };
      if (!r.ok) say(v.error ?? 'Claude didn’t answer.');
      else if (!v.safe || !v.new_code)
        say(`Claude isn’t sure it would stay the same, so it didn’t guess. ${v.need_to_know ?? ''}`);
      else {
        onFix([{ line: from, remove: to - from + 1, add: v.new_code.replace(/\n$/, '').split('\n') }]);
        say(`${v.what_changed} What could go wrong: ${v.could_go_wrong}`);
      }
    } catch {
      say('Claude took too long. Nothing changed.');
    }
    set('done');
  };
  return (
    <>
      <button
        type="button"
        className="btn small"
        data-kind="line"
        onClick={(e) => {
          e.currentTarget.focus();
          set('ask');
          say('');
          if (open) box.current?.showModal();
          else setOpen(true);
        }}
      >
        Ask Claude for a fix
      </button>
      {open &&
        createPortal(
          <dialog
            ref={box}
            className="sheet"
            aria-label="Ask Claude for a fix"
            style={{ maxWidth: 'min(860px, calc(100vw - 32px))' }}
          >
            <h2>Send these lines to Claude?</h2>
            {secret ? (
              <p className="warn">
                There’s something here that looks like a key or a password, so we won’t send it. We try to spot them,
                but we can miss one, so look yourself too. Take it out of the code first.
              </p>
            ) : (
              <p>
                Exactly these {to - from + 1} lines and the file’s name go to Anthropic, who make Claude. They may keep
                them for up to 30 days. Nothing else leaves your computer.
              </p>
            )}
            <div style={{ margin: '14px 0', maxHeight: '40vh', overflow: 'auto' }}>
              <Code text={text} parts={[[from, to]]} hot={[f.line, ...(f.also ?? [])]} />
            </div>
            <p aria-live="polite">{state === 'wait' ? 'Claude is reading. This can take a minute.' : words}</p>
            <div className="line" style={{ marginTop: 14 }}>
              {!secret && state !== 'done' && (
                <button type="button" className="btn small" aria-disabled={state === 'wait'} onClick={go}>
                  Yes, send them
                </button>
              )}
              <button type="button" className="btn small" data-kind="line" onClick={() => box.current?.close()}>
                {state === 'done' ? 'Close' : 'No'}
              </button>
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
