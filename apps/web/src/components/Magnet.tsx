'use client';
import Link from 'next/link';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { Spring, stillPlease } from '@/lib/env';
import { MainLink } from './Main';
type P = {
  children: ReactNode;
  href?: string;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
  kind?: 'ink' | 'line';
  className?: string;
  small?: boolean;
  pressed?: boolean;
  /** The main button of the page, with the moving colors. Only for links. */
  main?: boolean;
};
/** Leans toward the pointer from 56px away, at most 14px. The label moves a little more than the button (SPEC 7). */
export function Magnet({ children, href, onClick, kind = 'ink', className = '', small, pressed, main }: P) {
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = box.current!,
      inner = el.firstElementChild as HTMLElement;
    if (matchMedia('(pointer: coarse)').matches || stillPlease()) return;
    const x = new Spring(0, 0, 260, 20),
      y = new Spring(0, 0, 260, 20);
    let raf = 0,
      last = 0;
    const run = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const a = x.step(dt),
        b = y.step(dt);
      inner.style.transform = `translate(${x.x.toFixed(2)}px,${y.x.toFixed(2)}px)`;
      const label = inner.querySelector<HTMLElement>(':scope > span');
      if (label) label.style.transform = `translate(${(x.x * 0.28).toFixed(2)}px,${(y.x * 0.28).toFixed(2)}px)`;
      raf = a || b ? requestAnimationFrame(run) : 0;
    };
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(),
        dx = e.clientX - (r.left + r.width / 2),
        dy = e.clientY - (r.top + r.height / 2),
        near = Math.abs(dx) < r.width / 2 + 56 && Math.abs(dy) < r.height / 2 + 56,
        l = Math.hypot(dx, dy) || 1,
        m = Math.min(14, l * 0.24);
      const tx = near ? (dx / l) * m : 0,
        ty = near ? (dy / l) * m : 0;
      if (tx === x.to && ty === y.to) return;
      x.to = tx;
      y.to = ty;
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(run);
      }
    };
    addEventListener('pointermove', move, { passive: true });
    return () => {
      removeEventListener('pointermove', move);
      cancelAnimationFrame(raf);
    };
  }, []);
  // The road can still be gliding when somebody presses. If the button slides out from under a finger that kept still, the press counts anyway.
  useEffect(() => {
    const el = box.current!;
    let from: PointerEvent | null = null;
    const down = (e: PointerEvent) => {
        from = e.isPrimary && e.button === 0 ? e : null;
      },
      up = (e: PointerEvent) => {
        const a = from;
        from = null;
        if (!a || a.pointerId !== e.pointerId || Math.hypot(e.clientX - a.clientX, e.clientY - a.clientY) > 6) return;
        const b = el.firstElementChild as HTMLElement;
        if (!b.contains(document.elementFromPoint(e.clientX, e.clientY))) b.click();
      },
      drop = () => {
        from = null;
      };
    el.addEventListener('pointerdown', down);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', drop);
    return () => {
      el.removeEventListener('pointerdown', down);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', drop);
    };
  }, []);
  const p = { className: `btn ${small ? 'small' : ''}`, 'data-kind': kind, onClick },
    label = <span>{children}</span>;
  return (
    <span ref={box} className={`mag ${className}`}>
      {main ? (
        <MainLink href={href!} onClick={onClick}>
          {children}
        </MainLink>
      ) : href ? (
        href.startsWith('#') ? (
          <a href={href} {...p}>
            {label}
          </a>
        ) : (
          <Link href={href} prefetch={false} {...p}>
            {label}
          </Link>
        )
      ) : (
        <button type="button" aria-pressed={pressed} {...p}>
          {label}
        </button>
      )}
    </span>
  );
}
