import type { Metadata } from 'next';
import { CleanTool } from '@/components/CleanTool';
import { Foot } from '@/components/Foot';
import { Fresh } from '@/components/Fresh';
export const metadata: Metadata = {
  title: 'Clean hours',
  description: 'See when Virginia’s power is cleaner, and pick a better hour for a heavy computer job.',
};
export default function CleanHours() {
  return (
    <>
      <Fresh />
      <main id="main">
        <CleanTool />
      </main>
      <Foot />
    </>
  );
}
