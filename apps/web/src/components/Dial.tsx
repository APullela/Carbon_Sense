'use client';
import { useRef } from 'react';
import { clamp } from '@/lib/env';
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
    const p = el.current!.querySelector('svg')!;
    const m = p.getScreenCTM();
    let x = 0,
      y = 0;
    if (m && !el.current!.closest('[data-view="ride"]')) {
      const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
      x = q.x - 100;
      y = q.y - 100;
    } else {
      const r = el.current!.getBoundingClientRect();
      x = (e.clientX - r.left - r.width / 2) / r.width;
      y = (e.clientY - r.top - r.height / 2) / r.height;
    }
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
  const [x0, y0] = pt(-135, 78),
    [x1, y1] = pt(a, 78),
    [hx, hy] = pt(a, 78),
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
        <circle cx="100" cy="100" r="96" fill="#fff" stroke="#0A1F44" strokeWidth="6" />
        {Array.from({ length: 24 }, (_, i) => {
          const d = -135 + (i / 23) * 270,
            [ax, ay] = pt(d, 62),
            [bx, by] = pt(d, i % 2 ? 57 : 52);
          return (
            <path
              key={i}
              d={`M${ax!.toFixed(1)} ${ay!.toFixed(1)}L${bx!.toFixed(1)} ${by!.toFixed(1)}`}
              stroke="#0A1F44"
              strokeWidth="3"
            />
          );
        })}
        <path
          d={`M${x0} ${y0}A78 78 0 ${a + 135 > 180 ? 1 : 0} 1 ${x1} ${y1}`}
          fill="none"
          stroke="#FF93C9"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <circle cx={hx} cy={hy} r="15" fill="#FFCB1F" stroke="#0A1F44" strokeWidth="5" />
        <text x="100" y="108" textAnchor="middle" fontSize="40" fontWeight="800" fill="#0A1F44">
          {value}
        </text>
        <text x="100" y="132" textAnchor="middle" fontSize="19" fontWeight="650" fill="#0A1F44">
          {value === 1 ? 'hour' : 'hours'}
        </text>
      </svg>
    </div>
  );
}
