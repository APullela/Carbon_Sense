'use client';
import { cabins, clock } from '@cs/grid';
import { useMemo, useRef, type CSSProperties } from 'react';
import { gridCell, pickedCabin, pickedCell } from '@/lib/grid';
import { useCell } from '@/lib/use';
/** The next 24 hours as eight cabins of three hours. It turns slowly, and waits while you point at it. */
export function Wheel() {
  const { grid } = useCell(gridCell),
    p = useCell(pickedCell),
    list = useMemo(() => cabins(grid.next24), [grid]),
    on = pickedCabin(grid, p).i,
    root = useRef<HTMLDivElement>(null);
  const key = (e: React.KeyboardEvent, i: number) => {
    const d =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 7 : 0;
    if (!d) return;
    e.preventDefault();
    root.current!.querySelectorAll<HTMLButtonElement>('.cab')[(i + d) % 8]!.focus();
  };
  return (
    <div ref={root} className="wheel" role="group" aria-label="The next 24 hours, eight cabins of three hours">
      <div className="wheel-in">
        <img className="wheel-stand obj-shadow" src="/things/stand-shadow.webp" alt="" />
        <img className="wheel-stand" src="/things/stand.webp" alt="" />
        <span className="wheel-ring" data-dark="">
          <img src="/things/wheel-dark.webp" alt="" />
        </span>
        <span className="wheel-ring">
          <img src="/things/wheel.webp" alt="" />
        </span>
        <img className="wheel-hub obj-shadow" src="/things/hub-shadow.webp" alt="" />
        <img className="wheel-hub" src="/things/hub.webp" alt="" />
        {list.map((c) => (
          <div key={c.i} className="wheel-arm" style={{ '--i': c.i } as CSSProperties}>
            <button
              type="button"
              className="cab"
              aria-pressed={c.i === on}
              aria-label={`${clock(c.at)} ${Math.round(c.grams)} g, until ${clock(c.to)}${c.best ? ', the cleanest' : ''}, button ${c.i + 1} of 8`}
              onClick={() => pickedCell.set(c.i)}
              onKeyDown={(e) => key(e, c.i)}
            >
              <img className="obj-shadow" src="/things/cabin-shadow.webp" alt="" draggable={false} />
              <img className="obj-top" src={`/things/cabin${c.i === on ? '-on' : ''}.webp`} alt="" draggable={false} />
              <span className="cab-say">
                <b>{clock(c.at)}</b> <small>{Math.round(c.grams)} g</small>
              </span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
