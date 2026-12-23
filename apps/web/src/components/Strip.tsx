'use client';
import { clock, tierOf, type Grid } from '@cs/grid';
import type { ReactNode } from 'react';
const FILL = { clean: '#3ED6A8', middle: '#FFCB1F', dirty: '#FF6A4D' };
export const STRIP = { w: 960, h: 270, x: (h: number) => 24 + (h / 24) * 912 };
/** The chart starts at the cleanest hour, not at zero, so small hills look big. Every page that shows it says so. */
export function Stretched({ grid }: { grid: Grid }) {
  const v = grid.next24.map((h) => h.grams),
    lo = Math.min(...v),
    hi = Math.max(...v);
  return (
    <p className="hint">
      The hills are stretched so you can see them. The dirtiest hour is really {Math.round(((hi - lo) / lo) * 100)}%
      above the cleanest.
    </p>
  );
}
/** The coaster drawn flat: 24 posts, a track over them, and whatever stretch you chose. */
export function Strip({
  grid,
  from,
  length,
  children,
}: {
  grid: Grid;
  from?: number;
  length?: number;
  children?: ReactNode;
}) {
  const v = grid.next24.map((h) => h.grams),
    lo = Math.min(...v),
    hi = Math.max(...v),
    y = (g: number) => 196 - ((g - lo) / Math.max(1, hi - lo)) * 130,
    X = (h: number) => STRIP.x(h + 0.5),
    pts = v.map((g, h) => [X(h), y(g)] as const),
    d = pts
      .map(([a, b], i) => {
        if (!i) return `M${a} ${b}`;
        const p = pts[i - 1]!,
          m = (p[0] + a) / 2;
        return `C${m} ${p[1]} ${m} ${b} ${a} ${b}`;
      })
      .join('');
  const dirty = v.indexOf(hi),
    clean = v.indexOf(lo),
    boxed = from !== undefined && length !== undefined,
    a = boxed ? STRIP.x(from) : 0,
    b = boxed ? STRIP.x(from + length) : 0,
    inBox = boxed && b - a > 150 && X(clean) >= a && X(clean) <= b,
    near = boxed && !inBox && X(clean) > a - 80 && X(clean) < b + 80;
  // The label sits in the middle of the box, or clear of it, never across its edge.
  const cx = inBox ? (a + b) / 2 : near ? (a > 190 ? a - 74 : b + 74) : X(clean);
  return (
    <svg
      className="strip"
      viewBox={`0 0 ${STRIP.w} ${STRIP.h}`}
      role="img"
      aria-label={`The next 24 hours. Cleanest at ${clock(grid.next24[clean]!.at)}, ${Math.round(lo)} grams. Dirtiest at ${clock(grid.next24[dirty]!.at)}, ${Math.round(hi)} grams.`}
    >
      {from !== undefined && length !== undefined && (
        <rect
          x={STRIP.x(from)}
          y={20}
          width={STRIP.x(from + length) - STRIP.x(from)}
          height={206}
          fill="#C4F2D3"
          stroke="#0A1F44"
          strokeWidth="4"
        />
      )}
      {v.map((g, h) => (
        <rect
          key={h}
          x={X(h) - 8}
          y={y(g)}
          width={16}
          height={226 - y(g)}
          fill={FILL[tierOf(g, lo, hi)]}
          stroke="#0A1F44"
          strokeWidth="3"
        />
      ))}
      <path d={d} fill="none" stroke="#0A1F44" strokeWidth="16" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
      <path d={`M10 226H${STRIP.w - 10}`} stroke="#0A1F44" strokeWidth="5" />
      <g className="hours" fontSize="21" fontWeight="650" fill="#0A1F44" textAnchor="middle">
        {grid.next24.map((h, i) =>
          i % 3 === 0 ? (
            <text key={i} x={X(i)} y={254} data-odd={i % 6 ? '' : undefined}>
              {clock(h.at)}
            </text>
          ) : null,
        )}
      </g>
      <g className="ends" fontSize="21" fontWeight="800" fill="#0A1F44" textAnchor="middle">
        <text x={Math.min(880, Math.max(80, X(dirty)))} y={y(hi) - 18}>
          {Math.round(hi)} g<tspan>, dirty</tspan>
        </text>
        <text x={Math.min(880, Math.max(80, cx))} y={46}>
          {Math.round(lo)} g<tspan>, clean</tspan>
        </text>
      </g>
      {children}
    </svg>
  );
}
