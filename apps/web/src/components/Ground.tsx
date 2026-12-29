'use client';
import dynamic from 'next/dynamic';
import { noLooks } from '@/lib/gone';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { restCell } from '@/lib/page';
import { useCell } from '@/lib/use';
const Flow = dynamic(() => import('@lab/topographic-flow/topographic-flow').then((m) => m.TopographicFlow, noLooks), {
  ssr: false,
});
const Rings = dynamic(() => import('@lab/radial-echo/radial-echo').then((m) => m.RadialEcho, noLooks), { ssr: false });
/** Behind every page but the first: living lines of a map, some of them orange. They bend around the mouse, and show no data. The About page has big rings that come again and again. */
export function Ground() {
  const path = usePathname(),
    [on, setOn] = useState(false),
    [seen, setSeen] = useState(true),
    still = useCell(restCell),
    here = path !== '/' && path !== '/demo';
  // The words and the lights come first.
  useEffect(() => {
    if (!here || on) return;
    const t = setTimeout(() => setOn(true), 700);
    return () => clearTimeout(t);
  }, [here, on]);
  // Behind paper nobody sees them, so there they stop.
  useEffect(() => {
    if (!here) return;
    const seen = new Set<Element>(),
      eyes = new IntersectionObserver((list) => {
        for (const e of list) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
        setSeen(seen.size > 0);
      }),
      t = setTimeout(() => document.querySelectorAll('[data-lights]').forEach((e) => eyes.observe(e)), 100);
    return () => {
      clearTimeout(t);
      eyes.disconnect();
    };
  }, [here, path]);
  // The lines lie behind the page, so the mouse never touches them. They are told where it is.
  useEffect(() => {
    if (!here || !on) return;
    const tell = (e: PointerEvent) =>
      e.pointerType !== 'touch' &&
      document
        .querySelector('.ground > div')
        ?.dispatchEvent(new PointerEvent(e.type, { clientX: e.clientX, clientY: e.clientY, pointerType: 'mouse' }));
    const root = document.documentElement;
    addEventListener('pointermove', tell, { passive: true });
    root.addEventListener('pointerleave', tell);
    return () => {
      removeEventListener('pointermove', tell);
      root.removeEventListener('pointerleave', tell);
    };
  }, [here, on]);
  if (!here || !on) return null;
  if (path === '/about')
    return (
      <div className="ground ground-rings" aria-hidden="true">
        <Rings
          darkColor="#0d1418"
          blueColor="#1b2a31"
          pinkColor="#33464f"
          redColor="#b8481a"
          wineColor="#1b2a31"
          speed={0.03}
          maxFps={60}
          maxDpr={1.25}
          paused={still || !seen}
        />
      </div>
    );
  return (
    <div className="ground" aria-hidden="true">
      <Flow
        preset="graphite"
        backgroundColor="transparent"
        lineColor="#5f7681"
        accentColor="#ff6b2b"
        lineStyle="mixed"
        scale={420}
        density={6}
        lineWidth={1.2}
        speed={1.1}
        hover={0.7}
        hoverRadius={260}
        paused={still || !seen}
      />
    </div>
  );
}
