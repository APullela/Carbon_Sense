import type { Metadata } from 'next';
import { Club } from '@/components/Club';
import { Foot } from '@/components/Foot';
export const metadata: Metadata = {
  title: 'Clubs',
  description: 'Prove fixes together and watch them add up. No accounts, no names, no ranking.',
};
const ready =
  !process.env.NEXT_PUBLIC_HELPER &&
  !!(process.env.DATABASE_URL || process.env.CS_LOCAL_DB || process.env.NODE_ENV === 'development');
export default function Clubs() {
  return (
    <>
      <main id="main">
        <Club ready={ready} />
      </main>
      <Foot />
    </>
  );
}
