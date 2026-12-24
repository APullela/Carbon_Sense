import type { Metadata } from 'next';
import { Club } from '@/components/Club';
import { Foot } from '@/components/Foot';
export const metadata: Metadata = {
  title: 'Clubs',
  description: 'Prove fixes together and watch them add up. No accounts, no names, no ranking.',
};
export default function Clubs() {
  return (
    <>
      <main id="main">
        <Club />
      </main>
      <Foot />
    </>
  );
}
