'use client';
import { useEffect, useRef } from 'react';
import { stage, type Scene } from '@/lib/lights/stage';
/** One short name for each thing in a picture. The engine says where it is, so a name moves with its thing, and comes and leaves with the lights. */
export function Tags({ scene, names }: { scene: Scene; names: [name: string, what: string][] }) {
  const box = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const all = [...box.current!.children] as HTMLElement[],
      part = box.current!.closest('section')!,
      tags = {
        scene,
        top: () => part.offsetTop,
        go: (at: { x: number; y: number; size: number }[]) => {
          // In a tiny picture only the one in the middle has room for its name.
          const tight = at.length > 2 && Math.abs(at[1]!.x - at[0]!.x) < 64;
          all.forEach((el, i) => {
            const q = tight && i !== 1 ? undefined : at[i];
            el.style.transform = q
              ? `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translateX(-50%) scale(${q.size.toFixed(3)})`
              : 'scale(0)';
          });
        },
      };
    stage.tags.add(tags);
    return () => void stage.tags.delete(tags);
  }, [scene]);
  return (
    <ul ref={box} className="tags">
      {names.map(([name, what], i) => (
        <li key={i}>
          <b>{name}</b> <span>{what}</span>
        </li>
      ))}
    </ul>
  );
}
