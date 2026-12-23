'use client';
import { useEffect, useRef, useState } from 'react';
import { stillPlease } from '@/lib/env';
const SET = ' 0123456789AMPNGW:';
/** Letters on a station board. Each one turns through a few others before it lands. */
export function Flap({ text, size = 64 }: { text: string; size?: number }) {
  const [now, set] = useState(text),
    first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      set(text);
      return;
    }
    if (stillPlease()) {
      set(text);
      return;
    }
    let k = 0;
    const t = setInterval(() => {
      k++;
      set(
        [...text]
          .map((c, i) =>
            k > 3 + i ? c : SET[(SET.indexOf(c) + SET.length - (3 + i - k) - 1 + SET.length) % SET.length]!,
          )
          .join(''),
      );
      if (k > 4 + text.length) clearInterval(t);
    }, 55);
    return () => {
      clearInterval(t);
      set(text);
    };
  }, [text]);
  return (
    <span className="flap" style={{ fontSize: `min(${size}px, ${(size / 4.6).toFixed(1)}vw)` }}>
      <span className="vh">{text}</span>
      <span aria-hidden="true">
        {[...now].map((c, i) => (
          <b key={i} data-gap={c === ' ' ? '' : undefined} data-wide={c === 'M' || c === 'W' ? '' : undefined}>
            {c}
          </b>
        ))}
      </span>
    </span>
  );
}
