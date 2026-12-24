'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { COLORS, colorOf, stickerName, type Animal, type Color } from '@/content/stickers';
import { Spring, stillPlease } from '@/lib/env';

const dot = (x: number, y: number, r = 3.4) => <circle cx={x} cy={y} r={r} fill="#171B1D" stroke="none" />;
const FACES: Record<Animal, ReactNode> = {
  fox: (
    <>
      <path d="M12 12l16 13h24l16-13v29L40 69 12 41Z" />
      <path d="M12 41l16-3 12 31ZM68 41l-16-3-12 31Z" fill="#171B1D" stroke="none" opacity=".16" />
      {dot(30, 39)}
      {dot(50, 39)}
      {dot(40, 63, 4.6)}
    </>
  ),
  owl: (
    <>
      <path d="M14 12l14 8h24l14-8v32c0 16-12 25-26 25S14 60 14 44Z" />
      <circle cx="28" cy="36" r="11" />
      <circle cx="52" cy="36" r="11" />
      {dot(28, 36, 4.6)}
      {dot(52, 36, 4.6)}
      <path d="M36 46h8l-4 9Z" fill="#171B1D" />
    </>
  ),
  bear: (
    <>
      <circle cx="19" cy="22" r="10" />
      <circle cx="61" cy="22" r="10" />
      <circle cx="40" cy="43" r="27" />
      {dot(29, 37)}
      {dot(51, 37)}
      <ellipse cx="40" cy="53" rx="12" ry="9" />
      {dot(40, 50, 4.2)}
    </>
  ),
  frog: (
    <>
      <path d="M10 46c0-10 5-14 6-20a10 10 0 0 1 20-2h8a10 10 0 0 1 20 2c1 6 6 10 6 20 0 14-13 22-30 22S10 60 10 46Z" />
      {dot(26, 27, 4.2)}
      {dot(54, 27, 4.2)}
      <path d="M22 49c10 9 26 9 36 0" fill="none" />
    </>
  ),
  crab: (
    <>
      <path d="M19 57l-9 9M27 62l-4 8M61 57l9 9M53 62l4 8M20 45l-6-9M60 45l6-9" fill="none" />
      <path d="M14 38c-9-4-10-16-2-22l3 9 9-3c1 9-3 14-10 16ZM66 38c9-4 10-16 2-22l-3 9-9-3c-1 9 3 14 10 16Z" />
      <path d="M33 34v-9M47 34v-9" fill="none" />
      <ellipse cx="40" cy="49" rx="23" ry="16" />
      {dot(33, 24, 4.6)}
      {dot(47, 24, 4.6)}
      <path d="M32 54c5 4 11 4 16 0" fill="none" />
    </>
  ),
  turtle: (
    <>
      <path d="M20 50l-5 15h13l3-13M50 50l4 15h12l-5-15" />
      <circle cx="67" cy="42" r="9.500" />
      {dot(69.5, 40, 2.8)}
      <path d="M8 52C8 30 21 17 36 17s27 13 27 35Z" />
      <path d="M25 52l4-16h15l4 16M29 36l-9-9M44 36l8-9" fill="none" />
    </>
  ),
  cardinal: (
    <>
      <path d="M38 6c12 9 24 17 24 34 0 18-11 29-26 29S12 58 12 45c0-15 14-20 26-39Z" />
      <path d="M42 36c6-7 15-6 19 0l12 8-13 6c-5 4-14 3-18-1Z" fill="#171B1D" />
      <path d="M57 38l17 6-15 7Z" fill="#fff" />
      {dot(37, 33)}
      <path d="M19 50c4 8 10 11 17 10" fill="none" />
    </>
  ),
  fish: (
    <>
      <path d="M54 40l19-17v34Z" />
      <path d="M7 40c9-15 20-21 31-21 11 0 18 8 23 21-5 13-12 21-23 21-11 0-22-6-31-21Z" />
      {dot(23, 36, 3.8)}
      <path d="M36 28c5 7 5 17 0 24M47 33c3 5 3 9 0 14" fill="none" />
    </>
  ),
};
export function Face({ animal }: { animal: Animal }) {
  return (
    <g fill="#fff" stroke="#171B1D" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      {FACES[animal]}
    </g>
  );
}

const R = 56,
  FLAT = R + 2;
/**
 * A round sticker whose corner peels as you pull it, and lies flat again when you let go.
 * The fold is a line across the circle. Past the line the sticker is gone, and its mirror image is the paper back.
 */
export function Sticker({
  color,
  animal,
  size = 118,
  peel = true,
}: {
  color: Color;
  animal: Animal;
  size?: number;
  peel?: boolean;
}) {
  const id = useId(),
    cut = useRef<SVGRectElement>(null),
    side = useRef<SVGRectElement>(null),
    back = useRef<SVGCircleElement>(null),
    pull = useRef<(d: number) => void>(() => {});
  useEffect(() => {
    const s = new Spring(FLAT, FLAT, 240, 17);
    let raf = 0,
      last = 0;
    const draw = () => {
      const w = String(Math.max(0, 100 + s.x));
      cut.current?.setAttribute('width', w);
      side.current?.setAttribute('width', w);
      back.current?.setAttribute('cx', String(2 * s.x));
    };
    const run = (now: number) => {
      const on = s.step(Math.min(0.05, (now - last) / 1000));
      last = now;
      draw();
      raf = on ? requestAnimationFrame(run) : 0;
    };
    pull.current = (d) => {
      s.to = d;
      if (stillPlease()) {
        s.x = d;
        draw();
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(run);
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, []);
  const from = useRef<{ x: number; y: number } | null>(null),
    rest = () => {
      from.current = null;
      pull.current(FLAT);
    };
  const hold = peel
    ? {
        onPointerEnter: () => pull.current(R - 20),
        onPointerLeave: () => {
          if (!from.current) rest();
        },
        onPointerDown: (e: React.PointerEvent) => {
          from.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e: React.PointerEvent) => {
          if (from.current)
            pull.current(
              Math.max(6, R - 20 - Math.max(0, (from.current.x - e.clientX + from.current.y - e.clientY) * 0.6)),
            );
        },
        onPointerUp: rest,
        onPointerCancel: rest,
      }
    : {};
  return (
    <svg
      className="peel"
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={stickerName({ color, animal })}
      {...hold}
    >
      <clipPath id={`${id}a`}>
        <rect ref={cut} x="-100" y="-100" width={100 + FLAT} height="200" transform="translate(60 60) rotate(45)" />
      </clipPath>
      <clipPath id={`${id}b`}>
        <rect ref={side} x="-100" y="-100" width={100 + FLAT} height="200" />
      </clipPath>
      <g clipPath={`url(#${id}a)`}>
        <circle cx="60" cy="60" r={R} fill="#fff" stroke="#171B1D" strokeWidth="3" />
        <circle cx="60" cy="60" r="48" fill={colorOf(color).fill} />
        <g transform="translate(20 20)">
          <Face animal={animal} />
        </g>
      </g>
      <g transform="translate(60 60) rotate(45)" clipPath={`url(#${id}b)`}>
        <circle ref={back} cx={2 * FLAT} cy="0" r={R} fill="#E6EAE3" stroke="#171B1D" strokeWidth="3" />
      </g>
    </svg>
  );
}

/** Pick a color and an animal. That's the only name anybody has here. */
export function StickerPicker({
  value,
  onChange,
  name,
}: {
  value: { color: Color; animal: Animal };
  onChange: (v: { color: Color; animal: Animal }) => void;
  name: string;
}) {
  return (
    <div className="stack" style={{ gap: 12 }}>
      <fieldset className="swatches">
        <legend>Color</legend>
        {(Object.keys(COLORS) as Color[]).map((c) => (
          <label key={c}>
            <input
              type="radio"
              name={`${name}-color`}
              checked={value.color === c}
              onChange={() => onChange({ ...value, color: c })}
              aria-label={COLORS[c].name}
            />
            <span style={{ background: COLORS[c].fill }} />
          </label>
        ))}
      </fieldset>
      <fieldset className="swatches">
        <legend>Animal</legend>
        {(Object.keys(FACES) as Animal[]).map((a) => (
          <label key={a}>
            <input
              type="radio"
              name={`${name}-animal`}
              checked={value.animal === a}
              onChange={() => onChange({ ...value, animal: a })}
              aria-label={a}
            />
            <span style={{ background: COLORS[value.color].fill }}>
              <svg width="44" height="44" viewBox="0 0 80 80" aria-hidden="true">
                <Face animal={a} />
              </svg>
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
