'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
/** Hold it down for most of a second to say you mean it. Keyboards hold Enter or Space. */
export function Hold({ children, onDone, done }: { children: ReactNode; onDone: () => void; done?: boolean }) {
  const [on, set] = useState(false),
    [short, setShort] = useState(false),
    t = useRef(0),
    start = () => {
      if (done || t.current) return;
      set(true);
      setShort(false);
      t.current = window.setTimeout(() => {
        t.current = 0;
        set(false);
        onDone();
      }, 750);
    },
    /** Let go too early? Then say what to do, because a plain click looks like it did nothing. */
    stop = () => {
      if (t.current) setShort(true);
      clearTimeout(t.current);
      t.current = 0;
      set(false);
    };
  useEffect(() => () => clearTimeout(t.current), []);
  return (
    <>
      <button
        type="button"
        className="btn hold"
        data-on={on ? '' : undefined}
        aria-disabled={done || undefined}
        onPointerDown={(e) => {
          if (e.button === 0) start();
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            stop();
          }
        }}
        onBlur={stop}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (e.detail === 0 && !done && !t.current && e.nativeEvent.isTrusted && !on) onDone();
        }}
      >
        <span>{children}</span>
      </button>
      <span role="status">{short && !done ? 'Keep holding it down for a second.' : ''}</span>
    </>
  );
}
