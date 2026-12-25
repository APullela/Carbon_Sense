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
    const all = [...draw.current!.querySelectorAll<SVGGeometryElement>('path, circle, ellipse')],
      lines = all.filter((l) => l.getAttribute('stroke') !== 'none'),
      dots = all.filter((l) => l.tagName === 'circle' && l.getAttribute('stroke') === 'none'),
      // What is painted later covers what is behind it, like on the sticker.
      seen = lines.map((l) => {
        const over = lines.slice(lines.indexOf(l) + 1).filter((o) => getComputedStyle(o).fill !== 'none');
        return (p: DOMPoint) => !over.some((o) => o.isPointInFill(p));
      }),
      walk = (step: number) =>
        lines.flatMap((l, n) => {
          const long = l.getTotalLength(),
            k = Math.max(3, Math.round(long / step));
          return Array.from({ length: k }, (_, i) => l.getPointAtLength((long * i) / k)).filter(seen[n]!);
        });
    // Closer together until there are enough of them.
    let step = 4,
      line = walk(step);
    while (line.length < many - dots.length * 5 && step > 0.2) line = walk((step *= 0.96));
    const out = line.map((p): [number, number] => [p.x / 80, p.y / 80]);
    // Eyes and noses are small, so they get a few lights in the middle.
    for (const d of dots) {
      const x = Number(d.getAttribute('cx')),
        y = Number(d.getAttribute('cy'));
      for (let i = 0; i < 5; i++)
        out.push([(x + (i ? Math.cos(i * 1.571) * 2.2 : 0)) / 80, (y + (i ? Math.sin(i * 1.571) * 2.2 : 0)) / 80]);
    }
    // A beak or a fin reaches out on one side. The whole animal still stands in the middle.
    const [dx, dy] = [0, 1].map((k) => {
      const all = out.map((p) => p[k]!);
      return 0.5 - (Math.min(...all) + Math.max(...all)) / 2;
    });
    set(out.map(([x, y]) => [x + dx!, y + dy!]));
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
