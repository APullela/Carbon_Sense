'use client';
import { useRef } from 'react';
import { clamp } from '@/lib/env';
const R = 84;
/** Turn it to say how long a job takes. Half an hour to 12 hours, by pointer or arrow keys. */
export function Dial({
  value,
  onChange,
  min = 0.5,
  max = 12,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  const el = useRef<HTMLDivElement>(null),
    at = (v: number) => -135 + ((v - min) / (max - min)) * 270,
    a = at(value),
    pt = (deg: number, r: number) => [
      100 + Math.sin((deg * Math.PI) / 180) * r,
      100 - Math.cos((deg * Math.PI) / 180) * r,
    ];
  const move = (e: React.PointerEvent) => {
    // Measured in shares of the knob's own size.
    const r = el.current!.querySelector('svg')!.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width - 0.5,
      y = (e.clientY - r.top) / r.height - 0.5;
    let d = (Math.atan2(x, -y) * 180) / Math.PI;
    d = clamp(d, -135, 135);
    onChange(clamp(Math.round((min + ((d + 135) / 270) * (max - min)) * 2) / 2, min, max));
  };
  const key = (e: React.KeyboardEvent) => {
    const d = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5, PageUp: 2, PageDown: -2 }[e.key];
    if (e.key === 'Home') {
      e.preventDefault();
      onChange(min);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(max);
    } else if (d) {
      e.preventDefault();
      onChange(clamp(value + d, min, max));
    }
  };
  const [x0, y0] = pt(-135, R),
    [x1, y1] = pt(a, R),
    [xe, ye] = pt(135, R),
    words = `${value} ${value === 1 ? 'hour' : 'hours'}`;
  return (
    <div
      ref={el}
      className="dial"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={words}
      onKeyDown={key}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons) move(e);
      }}
    >
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <path
          d={`M${x0} ${y0}A${R} ${R} 0 1 1 ${xe} ${ye}`}
          fill="none"
          stroke="currentColor"
          strokeOpacity=".25"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d={`M${x0} ${y0}A${R} ${R} 0 ${a + 135 > 180 ? 1 : 0} 1 ${x1} ${y1}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx={x1} cy={y1} r="13" fill="currentColor" />
        <text x="100" y="112" textAnchor="middle" fontSize="62" fontWeight="700" fill="currentColor">
          {value}
        </text>
        <text x="100" y="140" textAnchor="middle" fontSize="22" fontWeight="600" fill="currentColor">
          {value === 1 ? 'hour' : 'hours'}
        </text>
      </svg>
    </div>
  );
}
