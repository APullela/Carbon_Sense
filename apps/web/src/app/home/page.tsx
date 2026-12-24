import type { Metadata } from 'next';
import { Page } from '@/components/Band';
import { HomeTool } from '@/components/HomeTool';
import { Segment } from '@/components/Segment';
export const metadata: Metadata = {
  title: 'At home',
  description: 'When to start a dishwasher, a dryer or a car charger, so it runs when Virginia’s power is cleaner.',
};
export default function Home() {
  return (
    <Page
      word="At home"
      lead="Clean hours work for more than code. Pick a machine and see when to start it."
      top={
        <Segment
          items={[
            { name: 'Code', href: '/clean-hours' },
            { name: 'At home', href: '/home' },
          ]}
          at={1}
          label="What are you timing?"
        />
      }
    >
      <HomeTool />
    </Page>
  );
}
