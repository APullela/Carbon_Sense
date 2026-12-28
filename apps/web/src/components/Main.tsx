'use client';
import { ChromaticButton } from '@lab/chromatic-button';
import { ChromaticSurface } from '@lab/chromatic-surface';
import Link from 'next/link';
import { restCell } from '@/lib/page';
import { useCell } from '@/lib/use';
import { useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
/** The owner's settings (December 28, 2026), but in the orange of this site and not in all colors. */
const LOOK = {
    color: '#ff6b2b',
    colorMode: 'fixed',
    speed: 0.7,
    paused: false,
    phase: 0,
    feather: 100,
    projectionScale: 174.7,
    intensity: 1.4,
    grain: 0,
    seed: 7,
    borderRadius: 50,
  } as const,
  COMES = {
    hoverEffect: 'flow',
    entrance: 'blur-up',
    entranceSpeed: 1,
    entranceBlur: 10,
    entranceDistance: 20,
    entranceScale: 0.65,
  } as const;
/**
 * The one main button of a page. Its colors rest when nobody has done anything for a while. They come from `src/lab`, which isn't in the public repo. Without that folder, `src/spare` stands in.
 * `className` still says how large it is: `btn`, `btn large` or `go`.
 */
export function Main({ className = 'btn', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <ChromaticButton {...LOOK} {...COMES} paused={useCell(restCell)} {...rest} className={`main ${className}`} />;
}
/** The same look on a real link, so a new tab, the Back button and screen readers work as with every other link. */
export function MainLink({
  href,
  className = 'btn',
  children,
  onClick,
}: {
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: (e: MouseEvent<HTMLElement>) => void;
}) {
  // The laboratory's surface only listens to buttons. On a link its colors flow faster while you point at it.
  const [near, setNear] = useState(false),
    still = useCell(restCell);
  return (
    <Link
      href={href}
      prefetch={false}
      className={`main chromatic-button ${className}`}
      data-entrance="blur-up"
      data-hover-effect="flow"
      onClick={onClick}
      onPointerEnter={(e) => setNear(e.pointerType !== 'touch')}
      onPointerLeave={() => setNear(false)}
      onFocus={(e) => setNear(e.currentTarget.matches(':focus-visible'))}
      onBlur={() => setNear(false)}
    >
      <ChromaticSurface {...LOOK} centerProjectionScale={174} speed={near ? 1.9 : LOOK.speed} paused={still} />
      <span className="chromatic-button-content main-words">{children}</span>
    </Link>
  );
}
