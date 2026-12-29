import type { Metadata } from 'next';
import { BeGate } from '@/components/BeGate';
import { Fan } from '@/components/Fan';
import { Foot } from '@/components/Foot';
import { Lessons } from '@/components/Lessons';
import { Quiz } from '@/components/Quiz';
import { Veil } from '@/components/Veil';
export const metadata: Metadata = {
  title: 'Learn',
  description: 'Five short lessons about computers and the power they use, each with something to try.',
};
export default function Learn() {
  return (
    <>
      <main id="main" className="learn" data-lights="" data-sky="dark">
        <h1>Five questions to play with.</h1>
        <Lessons />
        <Quiz />
        <BeGate />
        <Fan not="/learn" />
        <Veil />
      </main>
      <Foot />
    </>
  );
}
