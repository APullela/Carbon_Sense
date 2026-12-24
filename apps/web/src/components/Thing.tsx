import type { CSSProperties } from 'react';
/**
 * One object lying flat on the page: a photo of it, and a photo of its shadow. Point at it and it comes up off the page.
 * Every object is modeled in code and photographed from straight above, in tools/studio.
 */
export function Thing({ name, className = '', style }: { name: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={`obj ${className}`} style={style} aria-hidden="true">
      <img className="obj-shadow" src={`/things/${name}-shadow.webp`} alt="" draggable={false} />
      <img className="obj-top" src={`/things/${name}.webp`} alt="" draggable={false} />
    </span>
  );
}
