import type { Metadata } from 'next';
import { Foot } from '@/components/Foot';
import { Lessons } from '@/components/Lessons';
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
        <Veil />
      </main>
      <Foot />
    </>
  );
}
