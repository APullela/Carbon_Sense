import type { Metadata } from 'next';
import { HomeTool } from '@/components/HomeTool';
import { Foot } from '@/components/Foot';
import { Fresh } from '@/components/Fresh';
export const metadata: Metadata = {
  title: 'At home',
  description: 'When to start a dishwasher, a dryer or a car charger, so it runs when Virginia’s power is cleaner.',
};
export default function Home() {
  return (
    <>
      <Fresh />
      <main id="main">
        <HomeTool />
      </main>
      <Foot />
    </>
  );
}
