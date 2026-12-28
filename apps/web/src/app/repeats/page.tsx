import type { Metadata } from 'next';
import Link from 'next/link';
import { Foot } from '@/components/Foot';
import { Fresh } from '@/components/Fresh';
import { Veil } from '@/components/Veil';
import { Repeats } from '@/components/Repeats';
import { ONE_IN, SMALL } from '@/content/repeats';
export const metadata: Metadata = {
  title: 'Repeats',
  description: 'Find the checks a project runs again for nothing, and stop them.',
};
export default function RepeatsPage() {
  return (
    <>
      <Fresh />
      <main id="main">
        <Repeats />
        <p className="after-more">
          At 44 well-known projects it was 1 in {ONE_IN}, and at {SMALL.checking} small ones also 1 in {SMALL.oneIn}.{' '}
          <Link href="/how-we-know#count">How we counted</Link>
          <Veil />
        </p>
      </main>
      <Foot />
    </>
  );
}
