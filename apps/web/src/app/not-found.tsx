import type { Metadata } from 'next';
import Link from 'next/link';
export const metadata: Metadata = { title: 'Out of track' };
export default function NotFound() {
  return (
    <main id="main" className="lost">
      <h1 className="word">Out of track</h1>
      <p className="lead">This page isn’t here. The cart stopped just in time.</p>
      <p>
        <Link className="btn" href="/">
          Back to the start
        </Link>
      </p>
      <svg viewBox="0 0 1200 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <g stroke="#0B1B33" strokeWidth="9">
          {[60, 200, 340, 480, 620].map((x, i) => (
            <path
              key={x}
              d={`M${x - 26} 420L${x} ${[250, 196, 160, 150, 160][i]}M${x + 26} 420L${x} ${[250, 196, 160, 150, 160][i]}`}
            />
          ))}
        </g>
        <path d="M0 280C120 230 300 140 480 142S640 156 700 176" fill="none" stroke="#0B1B33" strokeWidth="34" />
        <path d="M0 280C120 230 300 140 480 142S640 156 700 176" fill="none" stroke="#fff" strokeWidth="16" />
        <path d="M700 160l24 14-30 8 26 16" fill="none" stroke="#0B1B33" strokeWidth="9" strokeLinejoin="round" />
        <g transform="translate(596 52) rotate(7)">
          <path
            d="M0 28h38l14 22h38V18h40l14 16v50H0Z"
            fill="#FF5C1A"
            stroke="#0B1B33"
            strokeWidth="9"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="92" r="14" fill="#fff" stroke="#0B1B33" strokeWidth="9" />
          <circle cx="112" cy="92" r="14" fill="#fff" stroke="#0B1B33" strokeWidth="9" />
        </g>
        <g fill="#fff">
          <path d="M880 300h150l-24-26h-34l-20-20h-34l-14 24Z" />
          <path d="M1040 150h110l-18-20h-26l-14-14h-24l-10 18Z" />
        </g>
      </svg>
    </main>
  );
}
