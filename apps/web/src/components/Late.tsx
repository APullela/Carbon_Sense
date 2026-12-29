'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { stillPlease } from '@/lib/env';
/** A moving picture that is only there for its looks. It is fetched when it comes near the window, and never where somebody asked for less motion. */
export function Late({
  className,
  near = '300px',
  still,
  children,
}: {
  className: string;
  near?: string;
  /** What stands there instead for somebody who asked for less motion. */
  still?: ReactNode;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null),
    [on, setOn] = useState<boolean | 'still'>(false);
  useEffect(() => {
    if (stillPlease()) return setOn('still');
    let t = 0;
    const eye = new IntersectionObserver(
      (list) => {
        if (!list.some((e) => e.isIntersecting)) return;
        eye.disconnect();
        // The words and the lights come first.
        t = window.setTimeout(() => setOn(true), 500);
      },
      { rootMargin: near },
    );
    eye.observe(box.current!);
    return () => {
      eye.disconnect();
      clearTimeout(t);
    };
  }, [near]);
  return (
    <div ref={box} className={className}>
      {on === 'still' ? still : on && children}
    </div>
  );
}
