'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { tierOf } from '@cs/grid';
import { clamp, stillPlease } from '@/lib/env';
import { gridCell } from '@/lib/grid';
import { useCell } from '@/lib/use';
const GAP = 31,
  TONE = { clean: '#58C79A', middle: '#FFC24A', dirty: '#F0674A' };
/**
 * The bottom edge of every page is a small coaster. Its hills are the next 24 hours of the grid, and the loops are only for fun.
 * Your scrolling drives the train: scroll down and it goes, scroll back and it backs up. A click sends it round once by itself.
 */
export function Track() {
  const { grid } = useCell(gridCell),
    box = useRef<HTMLButtonElement>(null),
    train = useRef<SVGGElement>(null),
    [W, setW] = useState(1200);
  useEffect(() => {
    const el = box.current!,
      o = new ResizeObserver(() => setW(Math.max(280, el.clientWidth)));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const small = W < 900,
    H = small ? 140 : 176,
    LOW = small ? 104 : 128,
    RISE = small ? 42 : 58;
  const { line, hill, posts, at, length } = useMemo(() => {
    const v = grid.next24.map((h) => h.grams),
      lo = Math.min(...v),
      hi = Math.max(...v),
      y = (x: number) => {
        const q = clamp((x / W) * 23, 0, 22.999),
          i = Math.floor(q),
          f = q - i,
          g = v[i]! + (v[i + 1]! - v[i]!) * f * f * (3 - 2 * f);
        return LOW - ((g - lo) / Math.max(1, hi - lo)) * RISE;
      },
      r = small ? 23 : 33,
      loops = small ? [0.22, 0.47] : [0.2, 0.45, 0.49, 0.93],
      P: [number, number][] = [];
    let x = -40,
      n = 0;
    while (x < W + 40) {
      const at = loops[n] === undefined ? 1e9 : loops[n]! * W;
      if (x >= at) {
        // Once round. The way out is a little further along than the way in, so the train doesn't meet itself.
        const y0 = y(x),
          drift = r * 0.7;
        for (let k = 1; k <= 40; k++) {
          const a = (k / 40) * Math.PI * 2;
          P.push([x + drift * (k / 40) + Math.sin(a) * r, y0 - r * 1.08 + Math.cos(a) * r * 1.08]);
        }
        x += drift;
        n++;
      }
      x += 5;
      P.push([x, y(x)]);
    }
    const D = [0];
    for (let i = 1; i < P.length; i++) D.push(D[i - 1]! + Math.hypot(P[i]![0] - P[i - 1]![0], P[i]![1] - P[i - 1]![1]));
    const length = D.at(-1)!,
      at = (d: number) => {
        const q = clamp(d, 0, length - 0.01);
        let a = 0,
          b = D.length - 1;
        while (b - a > 1) {
          const m = (a + b) >> 1;
          if (D[m]! <= q) a = m;
          else b = m;
        }
        const f = (q - D[a]!) / Math.max(1e-6, D[b]! - D[a]!),
          p = P[a]!,
          s = P[b]!;
        return { x: p[0] + (s[0] - p[0]) * f, y: p[1] + (s[1] - p[1]) * f, a: Math.atan2(s[1] - p[1], s[0] - p[0]) };
      };
    let hill = `M-6 ${H + 2}`;
    for (let q = -6; q <= W + 6; q += 6) hill += `L${q} ${(y(q) + 26).toFixed(1)}`;
    return {
      line: `M${P.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}`,
      hill: `${hill}L${W + 6} ${H + 2}Z`,
      posts: v.map((g, i) => {
        const X = clamp((i / 23) * W, 5, W - 5);
        return { x: X, y: y(X), c: TONE[tierOf(g, lo, hi)] };
      }),
      at,
      length,
    };
  }, [grid, W, small, H, LOW, RISE]);
  useEffect(() => {
    const cars = [...train.current!.children] as SVGGElement[],
      put = (d: number) =>
        cars.forEach((c, i) => {
          const s = at(d - i * GAP);
          c.setAttribute(
            'transform',
            `translate(${s.x.toFixed(1)} ${s.y.toFixed(1)}) rotate(${((s.a * 180) / Math.PI).toFixed(1)})`,
          );
        }),
      rest = () => {
        // It starts near the left and is over the last hill just as this strip leaves the top of the window.
        const all = document.documentElement.scrollHeight - innerHeight,
          away = box.current!.getBoundingClientRect().bottom + scrollY - 90;
        return length * (0.1 + 0.9 * clamp(scrollY / Math.max(1, Math.min(all, away))));
      };
    let raf = 0,
      d = rest(),
      last = 0,
      free = false;
    const frame = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000 || 0.016);
      last = now;
      if (free) {
        // What it loses in height it wins in speed, like a real one.
        d += Math.sqrt(150 ** 2 + 2 * 640 * Math.max(0, at(d).y - 20)) * dt;
        if (d - GAP * 3 > length) {
          d = -80;
          free = false;
        }
      } else {
        const to = rest();
        d += (to - d) * (1 - Math.exp(-dt * 13));
        if (Math.abs(to - d) < 0.4) {
          put(to);
          raf = 0;
          return;
        }
      }
      put(d);
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
        if (raf) return;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      },
      run = () => {
        if (stillPlease()) return;
        if (!free) d = -80;
        free = true;
        wake();
      },
      follow = () => (stillPlease() ? put(rest()) : wake());
    put(d);
    const el = box.current!;
    el.addEventListener('click', run);
    addEventListener('scroll', follow, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('click', run);
      removeEventListener('scroll', follow);
    };
  }, [at, length]);
  return (
    <button ref={box} type="button" className="track" aria-label="Send the coaster round again">
      <svg className="track-line" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={hill} fill="#fff" />
        {posts.map((p, i) => (
          <path
            key={i}
            d={`M${p.x - 4} ${p.y}L${p.x - 8} ${H}M${p.x + 4} ${p.y}L${p.x + 8} ${H}`}
            stroke={p.c}
            strokeWidth="4"
          />
        ))}
        <path d={line} fill="none" stroke="#E9D3A8" strokeWidth="13" strokeDasharray="3 9" />
        <path d={line} fill="none" stroke="#0E1B36" strokeWidth="9" />
        <path d={line} fill="none" stroke="#FFF3DC" strokeWidth="5" />
        <path d={line} fill="none" stroke="#C8402A" strokeWidth="1.5" />
        <g ref={train}>
          {['#FFC24A', '#C8402A', '#C8402A'].map((c, i) => (
            <g key={i} transform="translate(-99 0)">
              <circle cx="-6" cy="-14.5" r="4" fill="#F0C6A0" />
              <circle cx="5" cy="-14.5" r="4" fill="#8A5A3C" />
              <path d="M-9.5 -11h7v6h-7ZM1.5 -11h7v6h-7Z" fill={i % 2 ? '#5FB0E5' : '#F28FB1'} />
              <path
                d={i ? 'M-14 -9h28v7h-28Z' : 'M-14 -9h23q9 1 9 7h-32Z'}
                fill={c}
                stroke="#0E1B36"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="-8" cy="-1" r="2.8" fill="#0E1B36" />
              <circle cx="8" cy="-1" r="2.8" fill="#0E1B36" />
            </g>
          ))}
        </g>
      </svg>
    </button>
  );
}
