import Link from 'next/link';
export const LINKS = [
  ['Learn', '/learn'],
  ['How we know', '/how-we-know'],
  ['Clubs', '/club'],
  ['About', '/about'],
  ['Privacy', '/privacy'],
] as const;
export function Foot() {
  return (
    <footer className="pagefoot">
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
      <p>Started as a team project at 804 Hacks, October 2026.</p>
    </footer>
  );
}
