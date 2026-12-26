'use client';
import { useEffect, useRef } from 'react';
import { stage, type Scene } from '@/lib/lights/stage';
/** One short name for each thing in a picture. The engine says where it is, so a name moves with its thing, and comes and leaves with the lights. */
export function Tags({ scene, names }: { scene: Scene; names: [name: string, what: string][] }) {
  const box = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const all = [...box.current!.children] as HTMLElement[],
      part = box.current!.closest('section')!,
      ul = box.current!;
    let wide = 0;
    // Another language, or other letters, can make the names wider than their things stand apart.
    const grown = new ResizeObserver(() => (wide = Math.max(wide, ...all.map((el) => el.offsetWidth))));
    all.forEach((el) => grown.observe(el));
    const tags = {
      scene,
      top: () => part.offsetTop,
      go: (at: { x: number; y: number; size: number }[]) => {
        // In a tiny picture only the one in the middle has room for its name.
        const apart = at.length > 2 ? Math.abs(at[1]!.x - at[0]!.x) : 1e4,
          tight = apart < 64;
        if (at.length) ul.toggleAttribute('data-short', apart < wide + 6);
        all.forEach((el, i) => {
          const q = tight && i !== 1 ? undefined : at[i];
          el.style.transform = q
            ? `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translateX(-50%) scale(${q.size.toFixed(3)})`
            : 'scale(0)';
        });
      },
    };
    stage.tags.add(tags);
    return () => {
      grown.disconnect();
      stage.tags.delete(tags);
    };
  }, [scene]);
  return (
    <ul ref={box} className="tags">
      {names.map(([name, what], i) => (
        <li key={i} data-lift="">
          <b>{name}</b> <span>{what}</span>
        </li>
      ))}
    </ul>
  );
}
