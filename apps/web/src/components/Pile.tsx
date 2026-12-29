'use client';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { inkOf, pileCell, piles, word, type View } from '@/lib/lights/shapes';
import { show, stage, type Scene } from '@/lib/lights/stage';
import { useCell } from '@/lib/use';
/** A place that fills up with `n` lights. `hot` of them are waste, and `mint` of them are clean or saved. */
export type PileProps = {
  n: number;
  hot?: number;
  mint?: number;
  dim?: boolean;
  /** Fills from the top. */
  top?: boolean;
  /** Leaves room for this many, so the lights keep their size when there are fewer. */
  full?: number;
  /** So many in each row, when a row means something. */
  cols?: number;
  /** So many in each column, filled from left to right, like time. */
  rows?: number;
  /** Piles with the same group can be compared with each other. */
  group?: string;
  /** Places on a drawing, from 0 to 1, instead of rows. The first `mint` of them are lit. */
  points?: [number, number][];
  /** They land one by one, each so many seconds after the one before. `stage.drip` is the clock. */
  drip?: number;
  style?: CSSProperties;
};
export function Pile({ n, hot = 0, mint = 0, dim, top, full, cols, rows, group, points, drip, style }: PileProps) {
  return (
    <i
      className="pile"
      aria-hidden="true"
      data-n={n}
      data-hot={hot}
      data-mint={mint}
      data-full={full}
      data-cols={cols}
      data-rows={rows}
      data-group={group}
      data-points={points && JSON.stringify(points)}
      data-drip={drip}
      data-dim={dim ? '' : undefined}
      data-top={top ? '' : undefined}
      style={style}
    />
  );
}
/** Lets the lights lie down in the piles on this page, and again whenever `key` changes or the piles get another size. */
export function usePiles(key: string, secs = 1.3) {
  useEffect(() => {
    show({ shape: piles, open: true, once: true }, secs);
  }, [key, secs]);
  useEffect(() => {
    let w = 0,
      h = 0;
    const box = document.querySelector('.sky, .lessons');
    if (!box) return;
    // Letters arrive late and lines break, and then the piles stand somewhere else.
    const see = new ResizeObserver(() => {
      const q = box.getBoundingClientRect();
      if (w && (Math.abs(q.width - w) > 1 || Math.abs(q.height - h) > 1))
        show({ shape: piles, open: true, once: true }, 0.5);
      w = q.width;
      h = q.height;
    });
    see.observe(box);
    return () => see.disconnect();
  }, []);
}
export function Piles({ id, children }: { id: string; children: ReactNode }) {
  usePiles(id);
  return <>{children}</>;
}
/** How many real things one light stands for on this screen, in words. */
export function Each({ what, many, of = 1 }: { what: string; many: string; of?: number }) {
  const n = useCell(pileCell) * of;
  return n > 1 ? (
    <>
      Each light is {n} {many}
    </>
  ) : (
    <>Each light is one {what}</>
  );
}
/** A page with nothing to show writes its word in lights, in the room its words leave. */
export function LightWord({ text }: { text: string }) {
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    const scene: Scene = {
      shape: (v: View) => {
        const q = box.current?.getBoundingClientRect(),
          unit = (v.h * 2) / innerHeight;
        return word(
          v,
          inkOf(text, v.tall, v.tall ? 900 : 2200),
          q && v.h - (q.top + scrollY + q.height / 2) * unit,
          v.tall ? 0.8 : 1,
          q && (q.height / 2) * unit,
          '',
          q && (q.left + q.width / 2 - innerWidth / 2) * unit,
          q && Math.min(v.w * 0.88, (q.width / 2) * unit),
        );
      },
      open: true,
    };
    show(scene, 1.2);
    void document.fonts.load('600 100px "Geist Variable"', text).then(() => stage.forget?.(scene));
  }, [text]);
  return <i ref={box} className="lightword" aria-hidden="true" />;
}
