'use client';
import { clock, hourOf, weekday, type Grid, type Hour } from '@cs/grid';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { stillPlease } from '@/lib/env';
import { toneOf } from '@/lib/tone';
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
/** The coaster is the chart: a post for each hour, a track over them, and a car where your job starts. It can be one day or three. */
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
  const track = useMemo(() => pts.map(([a, b]) => ({ a, b })), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <svg
      className="strip"
      viewBox={`0 0 ${STRIP.w} ${STRIP.h}`}
      role="img"
      aria-label={`${long ? 'The next three days' : 'The next 24 hours'}. Cleanest at ${say(clean)}, ${Math.round(lo)} grams. Dirtiest at ${say(dirty)}, ${Math.round(hi)} grams.`}
    >
      {boxed && <rect className="strip-box" x={a} y={26} width={b - a} height={200} rx="10" />}
      {/* One lamp, up on the left. So every shadow falls down to the right, like under the objects. */}
      <g className="strip-dark" transform="translate(9 11)">
        <path d={d} strokeWidth={long ? 8 : 13} />
        <path d={v.map((g, h) => `M${X(h).toFixed(1)} ${(y(g) + 10).toFixed(1)}V212`).join('')} strokeWidth="5" />
      </g>
      {v.map((g, h) => (
        <path key={h} d={`M${X(h)} ${y(g) + 4}V226`} stroke={toneOf(g, lo, hi)} strokeWidth={long ? 5 : 9} />
      ))}
      <path className="strip-rail" d={d} strokeWidth={long ? 8 : 13} />
      <path className="strip-light" d={d} strokeWidth={long ? 2 : 3} transform="translate(-1 -2.5)" />
      <path className="strip-floor" d={`M10 227H${STRIP.w - 10}`} />
      {starts.slice(1).map((s) => (
        <path key={s} className="strip-floor" d={`M${x(s)} 227v30`} />
      ))}
      {boxed && !long && <Train track={track} to={from} />}
      <g className="hours" fontSize="20" fontWeight="500" textAnchor="middle">
        {days.map((d) =>
          // A day with only a few hours left on the chart has no room for its name.
          d.e - d.s > 6 ? (
            <text key={d.s} x={(x(d.s) + x(d.e)) / 2} y={256}>
              {d.name}
            </text>
          ) : null,
        )}
        {hours.map((h, i) =>
          !long && i % 3 === 0 ? (
            <text key={i} x={X(i)} y={256} data-odd={i % 6 ? '' : undefined}>
              {clock(h.at)}
            </text>
          ) : null,
        )}
      </g>
      <g className="ends" fontSize="21" fontWeight="700" textAnchor="middle">
        <text x={Math.min(880, Math.max(80, X(dirty)))} y={y(hi) - 20}>
          {Math.round(hi)}&nbsp;g<tspan>, dirty</tspan>
        </text>
        <text x={Math.min(880, Math.max(80, cx))} y={20}>
          {Math.round(lo)}&nbsp;g<tspan>, clean</tspan>
        </text>
      </g>
      {children}
    </svg>
  );
}
/** The car stands where your job would start, and drives there along the track when that changes. */
function Train({ track, to }: { track: { a: number; b: number }[]; to: number }) {
  const g = useRef<SVGGElement>(null),
    now = useRef(to);
  useEffect(() => {
    // Kept here, because the page can be left while the car is still driving.
    const el = g.current!;
    const put = (h: number) => {
      const i = Math.min(track.length - 2, Math.max(0, Math.floor(h))),
        p = track[i]!,
        q = track[i + 1]!,
        f = Math.min(1, Math.max(0, h - i)),
        // The track is a soft S from hour to hour, so look for the spot that is this far along.
        x = (t: number) => 1.5 * t - 1.5 * t * t + t * t * t;
      let t = f;
      for (let n = 0; n < 5; n++) t -= (x(t) - f) / (1.5 - 3 * t + 3 * t * t);
      const y = p.b + (q.b - p.b) * t * t * (3 - 2 * t),
        up = ((q.b - p.b) * 6 * t * (1 - t)) / ((q.a - p.a) * (1.5 - 3 * t + 3 * t * t));
      el.setAttribute(
        'transform',
        `translate(${(p.a + (q.a - p.a) * f).toFixed(1)} ${(y - 6).toFixed(1)}) rotate(${((Math.atan(up) * 180) / Math.PI).toFixed(1)})`,
      );
      now.current = h;
    };
    const from = now.current,
      long = stillPlease() ? 0 : Math.min(1400, 350 + Math.abs(to - from) * 90),
      t0 = performance.now();
    let raf = 0;
    const run = (t: number) => {
      const k = long ? Math.min(1, Math.max(0, (t - t0) / long)) : 1;
      put(from + (to - from) * k * k * (3 - 2 * k));
      if (k < 1) raf = requestAnimationFrame(run);
    };
    run(t0);
    return () => cancelAnimationFrame(raf);
  }, [track, to]);
  return (
    <g ref={g}>
      <image href="/things/front-shadow.webp" x="-86" y="-90" width="172" height="172" />
      <image href="/things/front.webp" x="-86" y="-90" width="172" height="172" />
    </g>
  );
}
