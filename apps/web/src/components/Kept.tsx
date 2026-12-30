'use client';
import { useEffect, useRef, useState } from 'react';
import { many } from '@/lib/count';
import { store } from '@/lib/env';
import { allKept, type Kept as One } from '@/lib/kept';
import { lastCell } from '@/lib/last';
import { setSound, soundCell } from '@/lib/sound';

/** The privacy page says what a browser remembers. Here it is shown, and each piece can be forgotten. */
export function Kept() {
  const [all, setAll] = useState<One[] | null>(null),
    [said, say] = useState(''),
    head = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const read = () => setAll(allKept());
    read();
    // Another tab may keep something, or forget it.
    addEventListener('storage', read);
    return () => removeEventListener('storage', read);
  }, []);
  const forget = (gone: One[], words: string) => {
    for (const k of gone) {
      // The page itself also holds these two for as long as it is open.
      if (k.key === 'cs-sound' && soundCell.get()) setSound(false);
      if (k.key === 'cs-last') lastCell.set('');
      store.drop(k.key);
    }
    setAll(allKept());
    say(words);
    head.current?.focus({ preventScroll: true });
  };
  const n = all?.length ?? 0;
  return (
    <section className="kept" id="kept">
      <div>
        <p className="num kept-n">{all ? n : '·'}</p>
        <h2 ref={head} tabIndex={-1}>
          {n === 1 ? 'thing in this browser' : 'things in this browser'}
        </h2>
        <p>We can’t see this list. It is read on your own device, right now.</p>
        <p aria-live="polite">{said}</p>
      </div>
      {n > 0 ? (
        <div>
          <ul>
            {all!.map((k) => (
              <li key={k.key}>
                <div>
                  <b>{k.what}</b>
                  <span>{k.more}</span>
                </div>
                <button
                  type="button"
                  className="how"
                  aria-label={`Forget: ${k.what}`}
                  onClick={() => forget([k], 'Forgotten.')}
                >
                  Forget
                </button>
              </li>
            ))}
          </ul>
          {n > 1 && (
            <button
              type="button"
              className="btn"
              data-kind="line"
              onClick={() => forget(all!, `${many(n, 'thing')} forgotten.`)}
            >
              Forget all of it
            </button>
          )}
        </div>
      ) : (
        <p className="kept-none">{all && 'Nothing. Look up a project or change a setting, and it will stand here.'}</p>
      )}
    </section>
  );
}
