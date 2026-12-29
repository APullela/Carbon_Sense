import Link from 'next/link';
import { Magnet } from './Magnet';
import { Peaks } from './Peaks';
import { Wordmark } from './Wordmark';
import { Veil } from './Veil';
export const LINKS = [
  ['Repeats', '/repeats'],
  ['Scan code', '/scan'],
  ['Clean hours', '/clean-hours'],
  ['At home', '/home'],
  ['Learn', '/learn'],
  ['How we know', '/how-we-know'],
  ['Demo', '/demo'],
  ['Clubs', '/club'],
  ['About', '/about'],
  ['Privacy', '/privacy'],
] as const;
/** `ask`: the first page ends with the question it began with. */
export function Foot({ ask }: { ask?: boolean }) {
  return (
    <footer className="foot">
      <div className="wrap">
        {ask && (
          <div className="foot-ask">
            <p className="word">What does your project run twice?</p>
            <span>
              <Magnet main href="/repeats">
                Find out
              </Magnet>
            </span>
          </div>
        )}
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
        <Wordmark />
      </div>
      <Peaks />
      <Veil />
    </footer>
  );
}
