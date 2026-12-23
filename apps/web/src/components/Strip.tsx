'use client';
import { clock, hourOf, tierOf, weekday, type Grid, type Hour } from '@cs/grid';
import type { ReactNode } from 'react';
const FILL = { clean: '#58C79A', middle: '#FFC24A', dirty: '#F0674A' };
export const STRIP = { w: 960, h: 270, x: (h: number, n = 24) => 24 + (h / n) * 912 };
/** The chart starts at the cleanest hour, not at zero, so small hills look big. Every page that shows it says so. */
export function Stretched({ grid, hours = grid.next24 }: { grid: Grid; hours?: Hour[] }) {
  const v = hours.map((h) => h.grams),
    lo = Math.min(...v),
    hi = Math.max(...v);
  return (
    <p className="hint">
      The hills are stretched so you can see them. The dirtiest hour is really {Math.round(((hi - lo) / lo) * 100)}%
      above the cleanest.
    </p>
  );
}
/** The coaster drawn flat: a post for each hour, a track over them, and whatever stretch you chose. It can be one day or three. */
export function Strip({
  grid,
  hours = grid.next24,
  from,
  length,
  children,
}: {
  grid: Grid;
  hours?: Hour[];
  from?: number;
  length?: number;
  children?: ReactNode;
}) {
  const v = hours.map((h) => h.grams),
    n = v.length,
    long = n > 24,
    lo = Math.min(...v),
    hi = Math.max(...v),
    y = (g: number) => 196 - ((g - lo) / Math.max(1, hi - lo)) * 130,
    x = (h: number) => STRIP.x(h, n),
    X = (h: number) => x(h + 0.5),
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
    a = boxed ? x(from) : 0,
    b = boxed ? x(from + length) : 0,
    inBox = boxed && b - a > 150 && X(clean) >= a && X(clean) <= b,
    near = boxed && !inBox && X(clean) > a - 80 && X(clean) < b + 80;
  // With three days on it, each day gets its name in the middle of its own stretch.
  const starts = long ? [0, ...hours.flatMap((h, i) => (i && hourOf(h.at) === 0 ? [i] : []))] : [],
    days = starts.map((s, i) => ({ s, e: starts[i + 1] ?? n, name: weekday(hours[s]!.at) })),
    say = (i: number) => (long ? `${clock(hours[i]!.at)} on ${weekday(hours[i]!.at)}` : clock(hours[i]!.at));
  // The label sits in the middle of the box, or clear of it, never across its edge.
  const cx = inBox ? (a + b) / 2 : near ? (a > 190 ? a - 74 : b + 74) : X(clean);
  return (
    <svg
      className="strip"
      viewBox={`0 0 ${STRIP.w} ${STRIP.h}`}
      role="img"
      aria-label={`${long ? 'The next three days' : 'The next 24 hours'}. Cleanest at ${say(clean)}, ${Math.round(lo)} grams. Dirtiest at ${say(dirty)}, ${Math.round(hi)} grams.`}
    >
      {boxed && <rect x={a} y={20} width={b - a} height={206} fill="#C4F2D3" stroke="#0E1B36" strokeWidth="4" />}
      {v.map((g, h) => (
        <rect
          key={h}
          x={X(h) - (long ? 4 : 8)}
          y={y(g)}
          width={long ? 8 : 16}
          height={226 - y(g)}
          fill={FILL[tierOf(g, lo, hi)]}
          stroke="#0E1B36"
          strokeWidth={long ? 1.5 : 3}
        />
      ))}
      <path d={d} fill="none" stroke="#0E1B36" strokeWidth={long ? 12 : 16} strokeLinecap="round" />
      <path d={d} fill="none" stroke="#fff" strokeWidth={long ? 6 : 8} strokeLinecap="round" />
      <path d={`M10 226H${STRIP.w - 10}`} stroke="#0E1B36" strokeWidth="5" />
      {starts.slice(1).map((s) => (
        <path key={s} d={`M${x(s)} 226v32`} stroke="#0E1B36" strokeWidth="3" />
      ))}
      <g className="hours" fontSize="21" fontWeight="650" fill="#0E1B36" textAnchor="middle">
        {days.map((d) =>
          // A day with only a few hours left on the chart has no room for its name.
          d.e - d.s > 6 ? (
            <text key={d.s} x={(x(d.s) + x(d.e)) / 2} y={254}>
              {d.name}
            </text>
          ) : null,
        )}
        {hours.map((h, i) =>
          !long && i % 3 === 0 ? (
            <text key={i} x={X(i)} y={254} data-odd={i % 6 ? '' : undefined}>
              {clock(h.at)}
            </text>
          ) : null,
        )}
      </g>
      <g className="ends" fontSize="21" fontWeight="800" fill="#0E1B36" textAnchor="middle">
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
