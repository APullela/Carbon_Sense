'use client';
import { useEffect, useRef } from 'react';
import { stage, type Scene, type Tag } from '@/lib/lights/stage';
import { visit } from '@/lib/wipe';
/** One short name for each thing in a picture. The engine says where it is, so a name moves with its thing, and comes and leaves with the lights. */
export function Tags({
  scene,
  names,
  links,
}: {
  scene: Scene;
  names: [name: string, what: string][];
  /** Each thing can lead to a part of this page. Then its name says where to, and a ring around it can be pressed too. */
  links?: [part: string, says: string][];
}) {
  const box = useRef<HTMLUListElement>(null),
    lies = useRef<Tag[]>([]);
  useEffect(() => {
    const all = [...box.current!.children] as HTMLElement[],
      rings = all.map((el) => el.querySelector<HTMLElement>('i')),
      part = box.current!.closest('section')!,
      ul = box.current!;
    let wide = 0;
    // Another language, or other letters, can make the names wider than their things stand apart.
    const grown = new ResizeObserver(() => (wide = Math.max(wide, ...all.map((el) => el.offsetWidth))));
    all.forEach((el) => grown.observe(el));
    const tags = {
      scene,
      top: () => part.offsetTop,
      go: (at: Tag[]) => {
        lies.current = at;
        // In a tiny picture only the one in the middle has room for its name.
        const apart = at.length > 2 ? Math.abs(at[1]!.x - at[0]!.x) : 1e4,
          tight = !links && apart < 64;
        // A name that is a link is never wider than 8 pixels less than its room, so one that wide had to break.
        const room = links && at.length > 1 ? Math.abs(at[1]!.lies.x - at[0]!.lies.x) : apart;
        if (at.length) ul.toggleAttribute('data-short', room < wide + (links ? 10 : 6));
        // Links always stay, so on a small phone their letters shrink instead.
        if (at.length > 1 && links) {
          const flat = `${room.toFixed(0)}px`;
          if (ul.style.getPropertyValue('--apart') !== flat) ul.style.setProperty('--apart', flat);
        }
        all.forEach((el, i) => {
          const q = tight && i !== 1 ? undefined : at[i];
          el.style.transform = q
            ? `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) scale(${q.size.toFixed(3)}) translateX(-50%)`
            : 'scale(0)';
          // The Tab key passes by what can't be seen.
          el.style.visibility = q && q.size > 0.05 ? '' : 'hidden';
          const ring = q && rings[i];
          if (!ring || !q.size) return;
          // The ring goes around the thing, which the road can show smaller than the name.
          const size = `${((q.r * 2) / q.size + 12).toFixed(1)}px`;
          if (ring.style.width !== size) ring.style.width = ring.style.height = size;
          ring.style.top = `${(-q.up / q.size).toFixed(1)}px`;
          ring.style.left = `calc(50% + ${(q.aside / q.size).toFixed(1)}px)`;
        });
      },
    };
    stage.tags.add(tags);
    return () => {
      stage.stir = null;
      grown.disconnect();
      stage.tags.delete(tags);
    };
  }, [scene, links]);
  return (
    <ul ref={box} className="tags" data-links={links && ''}>
      {names.map(([name, what], i) => (
        <li key={i}>
          {links ? (
            <>
              <a
                href={`#${links[i]![0]}`}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && visit(links[i]![0])) e.preventDefault();
                }}
                onPointerMove={(e) => {
                  const q = lies.current[i];
                  if (e.pointerType !== 'mouse' || !q) return;
                  const o = e.currentTarget.querySelector('i')!.getBoundingClientRect(),
                    x = ((e.clientX - o.left) / o.width) * 2 - 1,
                    y = 1 - ((e.clientY - o.top) / o.height) * 2,
                    far = Math.max(1, Math.hypot(x, y) / 0.72);
                  stage.stir = { ...q.lies, r: q.r, at: [x / far, y / far] };
                }}
                onPointerLeave={() => (stage.stir = null)}
              >
                <i aria-hidden="true" />
                <b>{links[i]![1]}</b>
              </a>
              <span>
                {name}
                <em>, {what}</em>
              </span>
            </>
          ) : (
            <>
              <b>{name}</b> <span>{what}</span>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
