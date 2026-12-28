import type { ButtonHTMLAttributes } from 'react';
import { ChromaticSurface } from './chromatic-surface';
type P = ButtonHTMLAttributes<HTMLButtonElement> & Record<string, unknown>;
/** A plain button of our own, for a copy of this repo without the laboratory's button. It only takes what every button takes. */
export function ChromaticButton({ children, className = '', type = 'button', onClick, disabled, title, ...rest }: P) {
  const aria = Object.fromEntries(Object.entries(rest).filter(([k]) => /^(aria|data)-/.test(k)));
  return (
    <button {...aria} type={type} className={className} onClick={onClick} disabled={disabled} title={title}>
      <ChromaticSurface />
      <span className="main-words">{children}</span>
    </button>
  );
}
