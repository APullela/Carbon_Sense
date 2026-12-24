import type { Metadata } from 'next';
import { Scanner } from '@/components/Scanner';
import { Foot } from '@/components/Foot';
export const metadata: Metadata = {
  title: 'Scan',
  description: 'Find code that does more work than it needs to. The files stay on your computer.',
};
export default function Scan() {
  return (
    <>
      <main id="main">
        <Scanner />
      </main>
      <Foot />
    </>
  );
}
