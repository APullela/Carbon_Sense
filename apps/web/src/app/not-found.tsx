import type { Metadata } from 'next';
import Link from 'next/link';
import { Thing } from '@/components/Thing';
export const metadata: Metadata = { title: 'Out of track' };
export default function NotFound() {
  return (
    <main id="main" className="lost" data-tone="brick">
      <div className="wrap">
        <h1 className="word">Out of track</h1>
        <p className="lead">This page isn’t here. The car stopped just in time.</p>
        <p>
          <Link className="btn" href="/">
            Back to the start
          </Link>
        </p>
        <Thing name="front" />
      </div>
    </main>
  );
}
