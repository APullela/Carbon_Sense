'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { drawnCell, stage } from '@/lib/lights/stage';
/** The one canvas behind every page. The words are there first, and the lights come when the browser has time. */
export function Lights() {
  const canvas = useRef<HTMLCanvasElement>(null),
    engine = useRef<{ look: () => void } | null>(null),
    path = usePathname();
  useEffect(() => {
    let off = false;
    const begin = () =>
      void import('@/lib/lights/engine')
        .then((m) => {
          if (!off && canvas.current && !engine.current) engine.current = m.start(canvas.current);
        })
        // The words and every tool work without the lights.
        .catch(() => drawnCell.set(''));
    const t = setTimeout(begin, 0);
    const at = (e: PointerEvent) => {
        stage.mouse.x = (e.clientX / innerWidth) * 2 - 1;
        stage.mouse.y = 1 - (e.clientY / innerHeight) * 2;
      },
      quiet = () => {
        stage.mouse.on = 0;
      };
    let rest = 0;
    const move = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        at(e);
        // Over a circle you can press, the lights stay together. They are what you point at.
        if ((e.target as Element | null)?.closest?.('.circles a')) return quiet();
        stage.mouse.on = 1;
        clearTimeout(rest);
        rest = window.setTimeout(quiet, 2600);
      },
      tap = (e: PointerEvent) => {
        if (e.pointerType !== 'touch') return;
        at(e);
        // Over a circle you can press, the lights stay together. They are what you point at.
        if ((e.target as Element | null)?.closest?.('.circles a')) return quiet();
        stage.mouse.on = 1;
        clearTimeout(rest);
        rest = window.setTimeout(quiet, 700);
      };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', tap, { passive: true });
    document.documentElement.addEventListener('pointerleave', quiet);
    return () => {
      off = true;
      clearTimeout(t);
      clearTimeout(rest);
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', tap);
      document.documentElement.removeEventListener('pointerleave', quiet);
    };
  }, []);
  useEffect(() => {
    const t = setTimeout(() => engine.current?.look(), 60);
    return () => clearTimeout(t);
  }, [path]);
  return <canvas ref={canvas} className="lights" aria-hidden="true" />;
}
