'use client';
import { useEffect, useMemo, useRef } from 'react';
import { stillPlease } from '@/lib/env';
import { gridCell } from '@/lib/grid';
import { useCell } from '@/lib/use';
const W = 1200,
  H = 100;
/** The bottom edge of every page is the next 24 hours of the grid. The cart rides it as you scroll. */
export function Track() {
  const { grid } = useCell(gridCell),
    box = useRef<HTMLDivElement>(null),
    cart = useRef<SVGSVGElement>(null);
  const { d, y } = useMemo(() => {
    const v = grid.next24.map((h) => h.grams),
      lo = Math.min(...v),
      hi = Math.max(...v),
      p = v.map((g) => 64 - ((g - lo) / Math.max(1, hi - lo)) * 46),
      X = (i: number) => (i / 23) * W;
    let s = `M0 ${p[0]}`;
    for (let i = 1; i < 24; i++) {
      const m = (X(i - 1) + X(i)) / 2;
      s += `C${m} ${p[i - 1]} ${m} ${p[i]} ${X(i)} ${p[i]}`;
    }
    return {
      d: s,
      y: (t: number) => {
        const q = Math.max(0, Math.min(22.999, t * 23)),
          i = Math.floor(q),
          f = q - i,
          e = f * f * (3 - 2 * f);
        return p[i]! + (p[i + 1]! - p[i]!) * e;
      },
    };
  }, [grid]);
  useEffect(() => {
    const el = box.current!,
      c = cart.current!,
      place = () => {
        const w = el.clientWidth,
          h = el.clientHeight,
          all = document.documentElement.scrollHeight - innerHeight,
          k = stillPlease() || all < 40 ? 0.12 : 0.05 + 0.9 * Math.min(1, scrollY / Math.min(all, 900)),
          a = y(k - 0.012),
          b = y(k + 0.012),
          turn = Math.atan2(((b - a) / H) * h, 0.024 * w);
        c.style.transform = `translate(${k * w - 30}px,${(y(k) / H) * h - 44}px) rotate(${turn}rad)`;
      };
    place();
    addEventListener('scroll', place, { passive: true });
    addEventListener('resize', place);
    return () => {
      removeEventListener('scroll', place);
      removeEventListener('resize', place);
    };
  }, [y]);
  return (
    <div ref={box} className="track" aria-hidden="true">
      <svg className="track-line" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        <path d={`${d}V${H}H0Z`} fill="#fff" />
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d={`M${(i / 23) * W} ${y(i / 23)}V${H}`}
            stroke="#0A1F44"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        <path d={`M0 ${H - 1}H${W}`} stroke="#0A1F44" strokeWidth="4" vectorEffect="non-scaling-stroke" />
        <path d={d} fill="none" stroke="#0A1F44" strokeWidth="13" vectorEffect="non-scaling-stroke" />
        <path d={d} fill="none" stroke="#fff" strokeWidth="6" vectorEffect="non-scaling-stroke" />
      </svg>
      <svg ref={cart} className="track-cart" width="60" height="44" viewBox="0 0 60 44">
        <path
          d="M5 14h14l5 8h12V10h14l5 6v18H5Z"
          fill="var(--cart, #FF93C9)"
          stroke="#0A1F44"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle cx="17" cy="36" r="5.500" fill="#fff" stroke="#0A1F44" strokeWidth="4" />
        <circle cx="43" cy="36" r="5.500" fill="#fff" stroke="#0A1F44" strokeWidth="4" />
      </svg>
    </div>
  );
}
