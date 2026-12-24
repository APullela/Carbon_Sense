'use client';
import { useEffect, useRef, useState } from 'react';
import type { Animal } from '@/content/stickers';
import { Pile, usePiles } from './Pile';
import { Face } from './Sticker';
const SPOTS = 210;
/** A club's animal, drawn with lights. Every proved fix lights one more of them. */
export function LightAnimal({ animal, lit }: { animal: Animal; lit: number }) {
  const draw = useRef<SVGSVGElement>(null),
    [points, set] = useState<[number, number][]>([]),
    many = Math.max(SPOTS, lit);
  useEffect(() => {
    const lines = [...draw.current!.querySelectorAll<SVGGeometryElement>('path, circle')].filter(
        (l) => l.getAttribute('stroke') !== 'none',
      ),
      dots = [...draw.current!.querySelectorAll<SVGGeometryElement>('circle[stroke=none]')],
      long = lines.reduce((s, l) => s + l.getTotalLength(), 0),
      step = long / (many - dots.length * 5),
      out: [number, number][] = [];
    for (const l of lines) {
      const all = l.getTotalLength(),
        k = Math.max(3, Math.round(all / step));
      for (let i = 0; i < k; i++) {
        const p = l.getPointAtLength((all * i) / k);
        out.push([p.x / 80, p.y / 80]);
      }
    }
    // Eyes and noses are small, so they get a few lights in the middle.
    for (const d of dots) {
      const x = Number(d.getAttribute('cx')),
        y = Number(d.getAttribute('cy'));
      for (let i = 0; i < 5; i++)
        out.push([(x + (i ? Math.cos(i * 1.571) * 2.2 : 0)) / 80, (y + (i ? Math.sin(i * 1.571) * 2.2 : 0)) / 80]);
    }
    set(out);
  }, [animal, many]);
  usePiles(`${lit} ${JSON.stringify(points)}`, 1.1);
  return (
    <div
      className="lightanimal"
      role="img"
      aria-label={`The club’s ${animal}, with ${lit} ${lit === 1 ? 'light' : 'lights'} lit`}
    >
      <svg ref={draw} viewBox="0 0 80 80" aria-hidden="true">
        <Face animal={animal} />
      </svg>
      {points.length > 0 && <Pile n={points.length} mint={lit} dim points={points} />}
    </div>
  );
}
