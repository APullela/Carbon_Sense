'use client';
import { useRef } from 'react';
import { clamp } from '@/lib/env';
/** The earliest and latest hour, as two handles on one bar. */
export function TrimRange({
  from,
  to,
  min = 0,
  max,
  gap,
  name,
  onChange,
}: {
  from: number;
  to: number;
  min?: number;
  max: number;
  gap: number;
  name: (h: number) => string;
  onChange: (from: number, to: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null),
    held = useRef<0 | 1 | null>(null),
    at = (h: number) => ((h - min) / (max - min)) * 100,
    move = (side: 0 | 1, h: number) =>
      side
        ? onChange(from, clamp(Math.round(h), Math.min(max, from + gap), max))
        : onChange(clamp(Math.round(h), min, Math.max(min, to - gap)), to);
  const hour = (e: React.PointerEvent) => {
      const r = el.current!.getBoundingClientRect();
      return min + ((e.clientX - r.left) / r.width) * (max - min);
    },
    key = (side: 0 | 1) => (e: React.KeyboardEvent) => {
      const v = side ? to : from,
        d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 3, PageDown: -3 }[e.key];
      if (d) {
        e.preventDefault();
        move(side, v + d);
      } else if (e.key === 'Home') {
        e.preventDefault();
        move(side, min);
      } else if (e.key === 'End') {
        e.preventDefault();
        move(side, max);
      }
    };
  return (
    <div
      ref={el}
      className="trim"
      onPointerDown={(e) => {
        const h = hour(e),
          s = Math.abs(h - from) <= Math.abs(h - to) ? 0 : 1;
        held.current = s;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(s, h);
        (el.current!.querySelectorAll('[role=slider]')[s] as HTMLElement).focus({ preventScroll: true });
      }}
      onPointerMove={(e) => {
        if (held.current !== null && e.buttons) move(held.current, hour(e));
      }}
      onPointerUp={() => {
        held.current = null;
      }}
      onLostPointerCapture={() => {
        held.current = null;
      }}
    >
      <span className="trim-bar" style={{ left: `${at(from)}%`, right: `${100 - at(to)}%` }} />
      {([0, 1] as const).map((s) => {
        const v = s ? to : from;
        return (
          <span
            key={s}
            role="slider"
            tabIndex={0}
            className="trim-hold"
            data-side={s}
            style={{ left: `${at(v)}%` }}
            aria-label={s ? 'Must be done by' : 'Not before'}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={v}
            aria-valuetext={name(v)}
            onKeyDown={key(s)}
          >
            <b>{name(v)}</b>
          </span>
        );
      })}
    </div>
  );
}
