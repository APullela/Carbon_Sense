import Link from 'next/link';
import { Skyline } from './Skyline';
export const LINKS = [
  ['Repeats', '/repeats'],
  ['Scan code', '/scan'],
  ['Learn', '/learn'],
  ['How we know', '/how-we-know'],
  ['Demo', '/demo'],
  ['Clubs', '/club'],
  ['About', '/about'],
  ['Privacy', '/privacy'],
] as const;
export function Foot() {
  return (
    <footer className="pagefoot">
      <Skyline />
      <nav aria-label="More pages">
        <ul>
          {LINKS.map(([a, b]) => (
            <li key={b}>
              <Link href={b} prefetch={false}>
                {a}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <p>Made for Technovation 2027.</p>
    </footer>
  );
}
